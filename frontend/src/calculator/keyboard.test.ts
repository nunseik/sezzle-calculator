import { describe, expect, it } from 'vitest'
import { keyToAction } from './keyboard'

describe('keyToAction', () => {
  it('maps digits', () => {
    for (const d of '0123456789') expect(keyToAction(d)).toEqual({ type: 'digit', digit: d })
  })

  it.each([
    ['.', { type: 'decimal' }],
    ['+', { type: 'operator', operator: 'add' }],
    ['-', { type: 'operator', operator: 'subtract' }],
    ['*', { type: 'operator', operator: 'multiply' }],
    ['/', { type: 'operator', operator: 'divide' }],
    ['^', { type: 'operator', operator: 'power' }],
    ['%', { type: 'operator', operator: 'percentage' }],
    ['Enter', { type: 'equals' }],
    ['=', { type: 'equals' }],
    ['Backspace', { type: 'backspace' }],
    ['Escape', { type: 'clear' }],
  ])('maps %s', (key, action) => {
    expect(keyToAction(key)).toEqual(action)
  })

  it('ignores other keys', () => {
    for (const key of ['a', 'Tab', 'F5', ' ', '12', 'toString']) expect(keyToAction(key)).toBeNull()
  })
})
