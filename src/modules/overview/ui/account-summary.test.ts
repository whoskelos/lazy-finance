import { expect, it } from 'vitest'
import { LEISURE, openApp } from '@/app/testing/open-app'
import type { Transaction } from '@/modules/transactions/domain/transaction'

const thisMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1, 0, 0, 1)
const lastMonth = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 15)
const movement = (changes: Partial<Transaction>) => ({
  id: 't1', status: 'confirmed', type: 'expense', amount: 2399, accountId: 'leisure', categoryId: 'food',
  merchant: null, note: null, source: 'manual', occurredAt: thisMonth, ...changes,
}) as Transaction

const accounts = [
  { ...LEISURE, initialBalance: 77111 },
  { ...LEISURE, id: 'savings', name: 'Ahorro', initialBalance: 100000 },
]
const transactions = [
  movement({}),
  movement({ id: 't2', amount: 1000, occurredAt: lastMonth }),
  movement({ id: 't3', amount: 500, accountId: 'savings', note: 'Comisión' }),
]

const summary = (app: Awaited<ReturnType<typeof openApp>>) =>
  app.wrapper.get('.summary dl').text().replace(/\s/g, ' ')

it('shows total, spent and available for every account together', async () => {
  const app = await openApp('/', { signedIn: true, accounts, transactions })

  // 771,11 + 1.000 - 23,99 - 10 - 5 available; 28,99 spent this month.
  expect(summary(app)).toBe('Disponible1.732,12 €Gastado28,99 €Total1.761,11 €')
})

it('narrows the figures and the list to the chosen account', async () => {
  const app = await openApp('/', { signedIn: true, accounts, transactions })
  await app.wrapper.get('select[name=overview-account]').setValue('leisure')

  expect(summary(app)).toBe('Disponible737,12 €Gastado23,99 €Total761,11 €')
  expect(app.wrapper.get('.movements').text()).not.toContain('Comisión')
})

it('updates the figures when a movement is added, edited and deleted', async () => {
  const app = await openApp('/', { signedIn: true, accounts: [accounts[0]] })

  await app.press('Añadir gasto')
  await app.wrapper.get('input[name=amount]').setValue('100')
  await app.wrapper.get('input[value=food]').setValue(true)
  await app.submit()
  expect(summary(app)).toBe('Disponible671,11 €Gastado100,00 €Total771,11 €')

  await app.wrapper.get('.movements button').trigger('click')
  await app.wrapper.get('input[name=amount]').setValue('50')
  await app.submit()
  expect(summary(app)).toBe('Disponible721,11 €Gastado50,00 €Total771,11 €')

  await app.wrapper.get('.movements button').trigger('click')
  await app.press('Eliminar gasto')
  await app.press('Sí, eliminar')
  expect(summary(app)).toBe('Disponible771,11 €Gastado0,00 €Total771,11 €')
})

it('records a new movement in the chosen account', async () => {
  const app = await openApp('/', { signedIn: true, accounts })
  await app.wrapper.get('select[name=overview-account]').setValue('savings')
  await app.press('Añadir gasto')

  expect(app.wrapper.get<HTMLSelectElement>('select[name=account]').element.value).toBe('savings')
})
