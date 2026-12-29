import { describe, expect, it } from 'vitest'
import { formatEuros, fromDecimal, parseEuros, toDecimal } from './money'

// Intl separates the amount and the currency with a non-breaking space.
const withPlainSpaces = (text: string) => text.replace(/\s/g, ' ')

describe('formatEuros', () => {
  it.each([
    [0, '0,00 €'],
    [1250, '12,50 €'],
    [117337, '1.173,37 €'],
    [-500, '-5,00 €'],
  ])('formats %i cents as %s', (cents, expected) => {
    expect(withPlainSpaces(formatEuros(cents))).toBe(expected)
  })
})

describe('parseEuros', () => {
  it.each([
    ['12,50', 1250],
    ['12.50', 1250],
    ['12.5', 1250],
    ['12', 1200],
    [' 1.234,56 € ', 123456],
    ['1.234', 123400],
    ['1234567,8', 123456780],
    ['0,29', 29],
    ['-20', -2000],
  ])('reads "%s" as %i cents', (text, cents) => {
    expect(parseEuros(text)).toBe(cents)
  })

  it.each(['', 'abc', '12,345', '1,234.56', '1.23,4', '12,', '--5', '12345678901'])(
    'rejects "%s"', (text) => {
      expect(parseEuros(text)).toBeNull()
    })
})

it('converts database decimals without floating-point errors', () => {
  expect(fromDecimal(1.15)).toBe(115)
  expect(fromDecimal(-0.29)).toBe(-29)
  expect(toDecimal(123456)).toBe(1234.56)
})
