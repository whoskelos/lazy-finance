import { expect, it } from 'vitest'
import { parseAmount } from './parse-amount.ts'

it.each([
  ['12,50 €', 12.5],
  ['12,50\u00a0€', 12.5],
  ['€12.50', 12.5],
  ['EUR 7', 7],
  ['1.234,56 €', 1234.56],
  ['1,234.56', 1234.56],
  [12.5, 12.5],
])('parses %j as %d', (input, expected) => {
  expect(parseAmount(input)).toBe(expected)
})

it.each(['', '0,00 €', '-5,00 €', '$12.50', '12.50 USD', '1.234', 'abc', null, undefined])(
  'leaves %j for review',
  (input) => {
    expect(parseAmount(input)).toBeNull()
  },
)
