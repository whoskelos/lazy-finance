import { expect, it } from 'vitest'
import { monthRange, occurredAtFrom, toDateInput, totalSpent, type Transaction } from './transaction'

it('covers the whole local month, including the change of year', () => {
  expect(monthRange(new Date(2026, 11, 29, 18))).toEqual({
    from: new Date(2026, 11, 1), to: new Date(2027, 0, 1),
  })
})

it('keeps the current time for today and uses noon for other days', () => {
  const now = new Date(2026, 11, 29, 0, 30)

  expect(toDateInput(now)).toBe('2026-12-29')
  expect(occurredAtFrom('2026-12-29', now)).toEqual(now)
  expect(occurredAtFrom('2026-12-28', now)).toEqual(new Date(2026, 11, 28, 12))
})

it('adds up pending and confirmed expenses, but not income', () => {
  const movement = (type: string, status: string, amount: number) => ({ type, status, amount }) as Transaction

  expect(totalSpent([
    movement('expense', 'confirmed', 1000),
    movement('expense', 'pending', 250),
    movement('income', 'confirmed', 9000),
  ])).toBe(1250)
})
