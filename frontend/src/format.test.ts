import { describe, expect, it } from 'vitest'
import { format } from './format'

describe('format', () => {
  it.each([
    [0, '0'],
    [-0, '0'],
    [5, '5'],
    [2.5, '2.5'],
    [1024, '1024'],
    [-20, '-20'],
    [-0.75, '-0.75'],
  ])('shows %d as %s', (value, want) => {
    expect(format(value)).toBe(want)
  })

  it('rounds to 12 significant digits', () => {
    expect(format(0.1 + 0.2)).toBe('0.3')
    expect(format(1 / 3)).toBe('0.333333333333')
    expect(format(2 / 3)).toBe('0.666666666667')
    expect(format(-2 / 3)).toBe('-0.666666666667')
    expect(format(123456.7890123456)).toBe('123456.789012')
  })

  it('trims trailing zeros without touching integer zeros', () => {
    expect(format(1.5)).toBe('1.5')
    expect(format(100)).toBe('100')
    expect(format(120.000000000001)).toBe('120')
  })

  it('keeps 12-digit integers in plain notation', () => {
    expect(format(999999999999)).toBe('999999999999')
    expect(format(-123456789012)).toBe('-123456789012')
  })

  it('uses exponent notation for very large values', () => {
    expect(format(1e12)).toBe('1e+12')
    expect(format(1234567890123)).toBe('1.23456789012e+12')
    expect(format(999999999999.9)).toBe('1e+12')
    expect(format(1.7976931348623157e308)).toBe('1.79769313486e+308')
    expect(format(-1e21)).toBe('-1e+21')
  })

  it('uses exponent notation for very small values', () => {
    expect(format(0.000001)).toBe('0.000001')
    expect(format(1e-7)).toBe('1e-7')
    expect(format(-2.5e-10)).toBe('-2.5e-10')
    expect(format(5e-324)).toBe('4.94065645841e-324')
  })
})
