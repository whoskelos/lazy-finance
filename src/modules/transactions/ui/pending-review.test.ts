import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { FOOD, LEISURE, openApp, SALARY, type App } from '@/app/testing/open-app'
import type { PendingTransaction } from '../domain/transaction'

const now = new Date()
const payment = (changes: Partial<PendingTransaction> = {}): PendingTransaction => ({
  id: 'p1', status: 'pending', type: 'expense', amount: 135, accountId: null, suggestedCategoryId: null,
  merchant: 'Panadería', note: null, source: 'applepay',
  occurredAt: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 1), ...changes,
})

const open = (...transactions: PendingTransaction[]) => openApp('/', {
  signedIn: true,
  accounts: [{ ...LEISURE, initialBalance: 10000 }],
  categories: [FOOD, SALARY],
  transactions,
})

const sheetTitle = (app: App) => app.wrapper.get('dialog h2').text()
const checked = (app: App) => app.wrapper.find('input[name=category]:checked')

it('says how many payments await confirmation', async () => {
  expect((await open()).wrapper.text()).not.toContain('por confirmar')
  expect((await open(payment())).wrapper.text()).toContain('1 pago por confirmar')
  expect((await open(payment(), payment({ id: 'p2' }))).wrapper.text()).toContain('2 pagos por confirmar')
})

it('confirms a payment with its category, account and concept, keeping its time', async () => {
  const pending = payment()
  const app = await open(pending)
  await app.press('Revisar')
  expect(sheetTitle(app)).toBe('Confirmar gasto')
  expect(app.wrapper.get('dialog').text()).toContain('Panadería')

  await app.wrapper.get('input[name=category][value=food]').setValue(true)
  await app.wrapper.get('input[name=note]').setValue('Pan')
  await app.submit()

  expect(app.data.transactions).toEqual([expect.objectContaining({
    status: 'confirmed', amount: 135, accountId: 'leisure', categoryId: 'food',
    note: 'Pan', occurredAt: pending.occurredAt, merchant: 'Panadería',
  })])
  expect(app.wrapper.text()).toContain('Gasto confirmado')
  expect(app.wrapper.text()).not.toContain('por confirmar')
  // 100,00 € minus the payment, now that it has an account.
  expect(app.wrapper.get('.summary dl').text()).toContain('98,65')
})

it('offers the suggested category already chosen', async () => {
  const app = await open(payment({ suggestedCategoryId: 'food' }))
  await app.press('Revisar')

  expect(checked(app).attributes('value')).toBe('food')
})

it('asks for the amount that did not arrive', async () => {
  const app = await open(payment({ amount: 0, suggestedCategoryId: 'food' }))
  await app.press('Revisar')
  expect(app.wrapper.get('dialog').text()).toContain('No llegó el importe')
  expect(app.wrapper.get<HTMLInputElement>('input[name=amount]').element.value).toBe('')

  await app.submit()
  expect(app.data.transactions[0].status).toBe('pending')

  await app.wrapper.get('input[name=amount]').setValue('2,50')
  await app.submit()
  expect(app.data.transactions[0]).toMatchObject({ status: 'confirmed', amount: 250 })
})

it('moves on to the next payment, oldest first, until none is left', async () => {
  const app = await open(
    payment({ id: 'new', merchant: 'Segundo', suggestedCategoryId: 'food' }),
    payment({
      id: 'old', merchant: 'Primero', suggestedCategoryId: 'food',
      occurredAt: new Date(now.getFullYear(), now.getMonth(), 1),
    }),
  )
  await app.press('Revisar')
  expect(app.wrapper.get('dialog').text()).toContain('Primero')

  await app.submit()
  expect(app.wrapper.get('dialog').text()).toContain('Segundo')

  await app.submit()
  expect(app.wrapper.find('dialog').exists()).toBe(false)
})

it('stops reviewing when the sheet is dismissed', async () => {
  const app = await open(payment(), payment({ id: 'p2' }))
  await app.press('Revisar')

  app.wrapper.get('dialog').element.dispatchEvent(new Event('close'))
  await flushPromises()

  expect(app.wrapper.find('dialog').exists()).toBe(false)
})

it('deletes a duplicated payment from the list', async () => {
  const app = await open(payment())
  await app.wrapper.get('.movements button').trigger('click')
  await app.press('Eliminar gasto')
  await app.press('Sí, eliminar')

  expect(app.data.transactions).toEqual([])
})

it('keeps the payment on screen when it cannot be confirmed', async () => {
  const app = await open(payment({ suggestedCategoryId: 'food' }))
  await app.press('Revisar')
  app.data.isOffline = true

  await app.submit()

  expect(app.wrapper.get('dialog [role=alert]').text()).toContain('No se pudo guardar')
  expect(app.data.transactions[0].status).toBe('pending')
})

/** Newest first, as the repository lists them. */
const two = () => [
  payment({ id: 'new', merchant: 'Segundo', suggestedCategoryId: 'food' }),
  payment({
    id: 'old', merchant: 'Primero', suggestedCategoryId: 'food',
    occurredAt: new Date(now.getFullYear(), now.getMonth(), 1),
  }),
]

it('keeps reviewing after deleting a duplicate', async () => {
  const app = await open(...two())
  await app.press('Revisar')

  await app.press('Eliminar gasto')
  await app.press('Sí, eliminar')

  expect(app.wrapper.get('dialog').text()).toContain('Segundo')
})

it('opens a single payment from the list without chaining the others', async () => {
  const app = await open(...two(), payment({ id: 'third', merchant: 'Tercero', suggestedCategoryId: 'food' }))
  await app.press('Revisar')
  await app.submit()
  app.wrapper.get('dialog').element.dispatchEvent(new Event('close'))
  await flushPromises()

  await app.wrapper.get('.movements button').trigger('click')
  await app.submit()

  expect(app.wrapper.find('dialog').exists()).toBe(false)
})

it('treats a confirmation whose answer was lost as done', async () => {
  const app = await open(payment({ suggestedCategoryId: 'food' }))
  await app.press('Revisar')
  app.data.loseConfirmResponse = true

  await app.submit()

  expect(app.wrapper.find('dialog').exists()).toBe(false)
  expect(app.wrapper.text()).toContain('Gasto confirmado')
  expect(app.wrapper.text()).not.toContain('por confirmar')
})

const lastMonth = (changes: Partial<PendingTransaction> = {}) => payment({
  id: 'older', merchant: 'Atrasado', suggestedCategoryId: 'food',
  occurredAt: new Date(now.getFullYear(), now.getMonth() - 1, 15), ...changes,
})
const available = (app: App) => app.wrapper.get('.summary dl').text()

it('counts and reviews the payments of earlier months too, oldest first', async () => {
  const app = await open(payment({ suggestedCategoryId: 'food' }), lastMonth())

  expect(app.wrapper.text()).toContain('2 pagos por confirmar')
  await app.press('Revisar')

  expect(app.wrapper.get('dialog').text()).toContain('Atrasado')
})

it('confirms a payment of an earlier month without counting it twice', async () => {
  const app = await open(lastMonth({ accountId: 'leisure' }))
  expect(available(app)).toContain('98,65')

  await app.press('Revisar')
  await app.submit()

  expect(app.data.transactions[0].status).toBe('confirmed')
  expect(app.wrapper.text()).not.toContain('por confirmar')
  expect(available(app)).toContain('98,65')
})

it('gives back the money of a deleted payment of an earlier month', async () => {
  const app = await open(lastMonth({ accountId: 'leisure' }))

  await app.press('Revisar')
  await app.press('Eliminar gasto')
  await app.press('Sí, eliminar')

  expect(app.wrapper.text()).not.toContain('por confirmar')
  expect(available(app)).toContain('100,00')
})

it('treats a lost answer about an earlier month as done', async () => {
  const app = await open(lastMonth())
  await app.press('Revisar')
  app.data.loseConfirmResponse = true

  await app.submit()

  expect(app.wrapper.find('dialog').exists()).toBe(false)
  expect(app.wrapper.text()).not.toContain('por confirmar')
})

it('does not report as confirmed a payment deleted on another device', async () => {
  const app = await open(payment({ accountId: 'leisure', suggestedCategoryId: 'food' }))
  await app.press('Revisar')
  app.data.transactions = []

  await app.submit()

  expect(app.wrapper.find('dialog [role=alert]').exists()).toBe(true)
})

it('leaves the balances of a past month alone when confirming a later payment', async () => {
  const app = await open(payment({ accountId: 'leisure', suggestedCategoryId: 'food' }))
  await app.press('Mes anterior')
  expect(available(app)).toContain('100,00')

  await app.press('Revisar')
  await app.submit()

  expect(available(app)).toContain('100,00')
})

const twoAccounts = (pending: PendingTransaction) => openApp('/', {
  signedIn: true,
  accounts: [LEISURE, { ...LEISURE, id: 'savings', name: 'Ahorro' }],
  categories: [FOOD, SALARY],
  transactions: [pending],
})
const account = (app: App) => app.wrapper.get<HTMLSelectElement>('select[name=account]')

it('asks for the account of an unlinked card instead of guessing one', async () => {
  const app = await twoAccounts(payment({ suggestedCategoryId: 'food' }))
  await app.press('Revisar')
  expect(account(app).element.value).toBe('')

  await app.submit()
  expect(app.wrapper.get('dialog [role=alert]').text()).toBe('Elige una cuenta.')
  expect(app.data.transactions[0].status).toBe('pending')

  await account(app).setValue('savings')
  await app.submit()
  expect(app.data.transactions[0]).toMatchObject({ status: 'confirmed', accountId: 'savings' })
})

it('keeps the account a linked card already gave', async () => {
  const app = await twoAccounts(payment({ accountId: 'savings' }))
  await app.press('Revisar')

  expect(account(app).element.value).toBe('savings')
})

it('chooses the only account there is', async () => {
  const app = await open(payment())
  await app.press('Revisar')

  expect(account(app).element.value).toBe('leisure')
})

it('keeps preselecting an account for a movement typed by hand', async () => {
  const app = await twoAccounts(payment())
  await app.press('Añadir gasto')

  expect(account(app).element.value).toBe('leisure')
})
