import { expect, it } from 'vitest'
import { FOOD, LEISURE, openApp, SALARY } from '@/app/testing/open-app'
import type { Transaction } from '@/modules/transactions/domain/transaction'

const now = new Date()
const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 1)
const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15)
const movement = (changes: Partial<Transaction>) => ({
  id: 't1', status: 'confirmed', type: 'expense', amount: 1000, accountId: 'leisure', categoryId: 'food',
  merchant: null, note: null, source: 'manual', occurredAt: thisMonth, ...changes,
}) as Transaction

const open = () => openApp('/', {
  signedIn: true,
  accounts: [{ ...LEISURE, initialBalance: 100000 }],
  categories: [FOOD, { ...FOOD, id: 'gifts', name: 'Regalos' }, SALARY],
  transactions: [
    movement({ note: 'Pan' }),
    movement({ id: 't2', amount: 3000, categoryId: 'gifts', note: 'Bufanda' }),
    movement({ id: 't3', amount: 500, note: 'Leche' }),
    movement({ id: 't4', type: 'income', categoryId: 'salary', amount: 50000 }),
    movement({ id: 't5', amount: 2000, note: 'Cena', occurredAt: lastMonth }),
  ],
})

const text = (value: string) => value.replace(/\s+/g, ' ').trim()
type App = Awaited<ReturnType<typeof openApp>>
const groups = (app: App) => app.wrapper.findAll('.groups summary').map((s) => text(s.text()))
const summary = (app: App) => text(app.wrapper.get('.summary dl').text())

it('groups the month by category, biggest expense first and income last', async () => {
  const app = await open()

  expect(groups(app)).toEqual(['Regalos67 %30,00 €', 'Comida33 %15,00 €', 'Nómina+500,00 €'])
  const food = app.wrapper.findAll('.groups details')[1]
  expect(food.text()).toContain('Pan')
  expect(food.text()).toContain('Leche')
  expect(food.text()).not.toContain('Bufanda')
})

it('browses previous months, with what was available when they closed', async () => {
  const app = await open()
  expect(app.wrapper.get('button[aria-label="Mes siguiente"]').attributes()).toHaveProperty('disabled')

  await app.press('Mes anterior')
  expect(groups(app)).toEqual(['Comida100 %20,00 €'])
  expect(summary(app)).toBe('Disponible al cerrar980,00 €Gastado20,00 €Total1000,00 €'.replace('1000,00', '1.000,00'))

  await app.press('Mes siguiente')
  expect(summary(app)).toBe('Disponible1.435,00 €Gastado45,00 €Total1.480,00 €')
})

it('keeps a movement added from a past month out of its closing figures', async () => {
  const app = await open()
  await app.press('Mes anterior')
  await app.press('Añadir gasto')
  await app.wrapper.get('input[name=amount]').setValue('5')
  await app.wrapper.get('input[value=food]').setValue(true)
  await app.submit()

  expect(summary(app)).toContain('980,00 €')
})
