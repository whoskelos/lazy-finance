import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { FOOD, LEISURE, openApp, SALARY, type App } from '@/app/testing/open-app'
import type { ConfirmedTransaction } from '../domain/transaction'

const now = new Date()
const movement = (changes: Partial<ConfirmedTransaction> = {}): ConfirmedTransaction => ({
  id: 't1', status: 'confirmed', type: 'expense', amount: 2000, accountId: 'leisure', categoryId: 'food',
  merchant: null, note: null, source: 'manual',
  occurredAt: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 1), ...changes,
})
const refund = (changes: Partial<ConfirmedTransaction> = {}) =>
  movement({ id: 'r1', isRefund: true, ...changes })
const open = (...transactions: ConfirmedTransaction[]) => openApp('/', {
  signedIn: true,
  accounts: [{ ...LEISURE, initialBalance: 10000 }],
  categories: [FOOD, SALARY],
  transactions,
})

const figures = (app: App) => app.wrapper.get('.summary dl').text().replace(/\s/g, ' ')
const categoryNames = (app: App) => app.wrapper.findAll('dialog .chip').map((chip) => chip.text())
const toast = (app: App) => app.wrapper.get('.toast[role=status]').text()

async function addRefund(app: App, amount: string) {
  await app.press('Añadir ingreso')
  await app.wrapper.get('input[name=refund]').setValue(true)
  await app.wrapper.get('input[name=amount]').setValue(amount)
  await app.wrapper.get('input[name=category][value=food]').setValue(true)
  await app.submit()
}

it('gives the money back to what is available without raising the total', async () => {
  const app = await open(movement())
  expect(figures(app)).toContain('80,00')

  await addRefund(app, '20')

  expect(figures(app)).toMatch(/100,00 €.*Gastado0,00 €.*Total100,00 €/)
  expect(app.data.transactions[1]).toMatchObject({ type: 'expense', isRefund: true, amount: 2000 })
  expect(toast(app)).toBe('Devolución guardada')
})

it('offers expense categories once an income is marked as a refund', async () => {
  const app = await open()
  await app.press('Añadir ingreso')
  expect(categoryNames(app)).toEqual(['Nómina'])
  await app.wrapper.get('input[name=category][value=salary]').setValue(true)

  await app.wrapper.get('input[name=refund]').setValue(true)

  expect(categoryNames(app)).toEqual(['Comida'])
  await app.wrapper.get('input[name=amount]').setValue('5')
  await app.submit()
  expect(app.wrapper.get('dialog [role=alert]').text()).toBe('Elige una categoría.')
})

it('keeps a plain income raising the total', async () => {
  const app = await open(movement())
  await app.press('Añadir ingreso')
  await app.wrapper.get('input[name=amount]').setValue('20')
  await app.wrapper.get('input[name=category][value=salary]').setValue(true)
  await app.submit()

  expect(figures(app)).toContain('Total120,00 €')
  expect(app.data.transactions[1].isRefund).toBeUndefined()
})

it('does not offer to refund an expense', async () => {
  const app = await open()
  await app.press('Añadir gasto')

  expect(app.wrapper.find('input[name=refund]').exists()).toBe(false)
})

it('subtracts a partial refund from its category and shows it as money back', async () => {
  const app = await open(movement(), refund({ amount: 500 }))

  expect(app.wrapper.get('.group__total').text().replace(/\s/g, ' ')).toBe('15,00 €')
  expect(figures(app)).toContain('Gastado15,00 €')
  const row = app.wrapper.findAll('.movements__item').find((item) => item.text().includes('devolución'))!
  expect(row.get('.movements__amount').text()).toContain('+')
})

it('allows a month where more came back than was spent', async () => {
  const app = await open(refund({ amount: 500 }))

  expect(figures(app)).toContain('Gastado-5,00 €')
  expect(app.wrapper.get('.summary__percentage').text()).toContain('0 %')
  expect(app.wrapper.findAll('.summary__slice')).toHaveLength(0)
})

it('edits and deletes a refund as such', async () => {
  const app = await open(movement(), refund({ amount: 500 }))
  const row = app.wrapper.findAll('.movements__row').find((item) => item.text().includes('devolución'))!
  await row.trigger('click')
  await flushPromises()
  expect(app.wrapper.get('dialog h2').text()).toBe('Editar devolución')

  await app.press('Eliminar devolución')
  await app.press('Sí, eliminar')

  expect(toast(app)).toBe('Devolución eliminada')
  expect(figures(app)).toContain('Gastado20,00 €')
})

it('never gives a category more than the whole of what was spent', async () => {
  const app = await openApp('/', {
    signedIn: true,
    accounts: [LEISURE],
    categories: [FOOD, { ...FOOD, id: 'home', name: 'Casa' }],
    transactions: [movement(), refund({ categoryId: 'home', amount: 1500 })],
  })

  expect(app.wrapper.findAll('.group__share').map((share) => share.text())).toEqual(['100 %', ''])
})
