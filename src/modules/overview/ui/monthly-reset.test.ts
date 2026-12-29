import { expect, it } from 'vitest'
import { LEISURE, openApp } from '@/app/testing/open-app'
import type { Transaction } from '@/modules/transactions/domain/transaction'

const now = new Date()
const monthsAgo = (months: number) => new Date(now.getFullYear(), now.getMonth() - months, 1, 0, 0, 1)
const movement = (changes: Partial<Transaction>) => ({
  id: 't1', status: 'confirmed', type: 'expense', amount: 2000, accountId: 'leisure', categoryId: 'food',
  merchant: null, note: null, source: 'manual', occurredAt: monthsAgo(0), ...changes,
}) as Transaction

const open = (resetsMonthly: boolean) => openApp('/', {
  signedIn: true,
  // Created last month, with 1.000 to start with.
  accounts: [{ ...LEISURE, initialBalance: 100000, createdAt: monthsAgo(1), resetsMonthly }],
  transactions: [
    movement({ id: 't0', amount: 10000, occurredAt: monthsAgo(1) }),
    movement({ id: 't1', amount: 2000 }),
    movement({ id: 't2', type: 'income', categoryId: 'salary', amount: 50000 }),
  ],
})
const summary = (app: Awaited<ReturnType<typeof openApp>>) =>
  app.wrapper.get('.summary dl').text().replace(/\s/g, ' ')

it('carries the balance over by default', async () => {
  const app = await open(false)
  expect(summary(app)).toBe('Disponible1.380,00 €Gastado20,00 €Total1.400,00 €')
})

it('starts a later month from zero plus its income', async () => {
  const app = await open(true)
  expect(summary(app)).toBe('Disponible480,00 €Gastado20,00 €Total500,00 €')
})

it('keeps the initial balance in the month the account was created', async () => {
  const app = await open(true)
  await app.press('Mes anterior')
  expect(summary(app)).toBe('Disponible al cerrar900,00 €Gastado100,00 €Total1.000,00 €')
})

it('is chosen in the account settings', async () => {
  const app = await openApp('/settings', { signedIn: true })
  await app.press('Editar Ocio')
  const box = app.wrapper.get<HTMLInputElement>('input[name=resetsMonthly]')
  expect(box.element.checked).toBe(false)

  await box.setValue(true)
  await app.submit()
  expect(app.data.accounts[0].resetsMonthly).toBe(true)
})
