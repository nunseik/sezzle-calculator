import { describe, expect, it } from 'vitest'
import { format } from '../format'
import { displayValue, initialState, MAX_DIGITS, reducer, type Action, type State } from './reducer'

const keyActions: Record<string, Action> = {
  '.': { type: 'decimal' },
  '±': { type: 'toggleSign' },
  '⌫': { type: 'backspace' },
  AC: { type: 'clear' },
  '+': { type: 'operator', operator: 'add' },
  '−': { type: 'operator', operator: 'subtract' },
  '×': { type: 'operator', operator: 'multiply' },
  '÷': { type: 'operator', operator: 'divide' },
  '^': { type: 'operator', operator: 'power' },
  '%': { type: 'operator', operator: 'percentage' },
  '=': { type: 'equals' },
  '√': { type: 'sqrt' },
}

/** Presses space-separated keys, e.g. `press('1 2 ÷ 4 =')`. Digits within a token are typed one by one. */
function press(keys: string, state: State = initialState): State {
  return keys
    .split(' ')
    .filter(Boolean)
    .flatMap((token): Action[] =>
      keyActions[token] ? [keyActions[token]] : [...token].map((digit) => ({ type: 'digit', digit })),
    )
    .reduce(reducer, state)
}

const resolved = (result: number): Action => ({ type: 'resolved', result })
const failed = (code: string): Action => ({ type: 'failed', code })

describe('digit entry', () => {
  it('starts at 0 with nothing entered', () => {
    expect(displayValue(initialState)).toBe('0')
    expect(initialState.hasEntry).toBe(false)
  })

  it('appends digits', () => {
    expect(displayValue(press('123'))).toBe('123')
  })

  it('drops leading zeros', () => {
    expect(press('007').entry).toBe('7')
    expect(press('0 0').entry).toBe('0')
  })

  it('keeps zeros after a decimal point', () => {
    expect(displayValue(press('0 . 0 0 5'))).toBe('0.005')
  })

  it(`ignores digits beyond ${MAX_DIGITS}`, () => {
    const full = press('123456789012345')
    expect(press('6', full).entry).toBe('123456789012345')
    expect(press('± . 9', full).entry).toBe('-123456789012345.')
  })

  it('allows one decimal point per number', () => {
    expect(press('1 . 2 . 3').entry).toBe('1.23')
  })

  it('starts with 0. when the point comes first', () => {
    expect(press('.').entry).toBe('0.')
    expect(press('5 + .').entry).toBe('0.')
  })

  it('ignores anything that is not a single digit', () => {
    expect(reducer(initialState, { type: 'digit', digit: 'x' })).toBe(initialState)
    expect(reducer(initialState, { type: 'digit', digit: '12' })).toBe(initialState)
  })
})

describe('sign', () => {
  it('toggles the number being typed', () => {
    expect(press('5 ±').entry).toBe('-5')
    expect(press('5 ± ±').entry).toBe('5')
  })

  it('replaces the zero of -0 with the next digit', () => {
    expect(press('0 ± 7').entry).toBe('-7')
  })

  it('does nothing before a number is entered', () => {
    expect(press('±')).toEqual(initialState)
    expect(press('5 + ±').entry).toBe('5')
  })

  it('negates a result exactly', () => {
    const result = reducer(press('1 ÷ 3 ='), resolved(1 / 3))
    expect(Number(press('±', result).entry)).toBe(-1 / 3)
  })
})

describe('delete', () => {
  it('removes the last character', () => {
    expect(press('1 2 3 ⌫').entry).toBe('12')
    expect(press('1 . ⌫').entry).toBe('1')
  })

  it('goes back to 0, with nothing entered, after the last digit', () => {
    const state = press('5 ⌫')
    expect(displayValue(state)).toBe('0')
    expect(state.hasEntry).toBe(false)
    expect(press('1 2 ⌫').hasEntry).toBe(true)
    expect(press('5 ± ⌫').entry).toBe('0') // only the sign was left
  })

  it('leaves b unentered when its last digit is removed', () => {
    const state = press('5 + 3 ⌫')
    expect(state.hasEntry).toBe(false)
    expect(press('=', state).request).toBeNull()
  })

  it('does not edit a result', () => {
    const result = reducer(press('2 + 3 ='), resolved(5))
    expect(press('⌫', result)).toBe(result)
  })
})

describe('binary operations', () => {
  it('shows the pending expression and keeps a on the main line', () => {
    const state = press('1 2 ÷')
    expect(state.expression).toBe('12 ÷')
    expect(displayValue(state)).toBe('12')
  })

  it('requests a op b on =', () => {
    expect(press('1 2 ÷ 4 =').request).toEqual({ op: 'divide', a: 12, b: 4 })
  })

  it('ignores keys while a request is in flight', () => {
    const busy = press('1 2 ÷ 4 =')
    for (const key of ['7', '.', '±', '⌫', 'AC', '+', '=', '√']) {
      expect(press(key, busy)).toBe(busy)
    }
  })

  it('shows the result, which becomes the next a', () => {
    const result = reducer(press('1 2 ÷ 4 ='), resolved(3))
    expect(displayValue(result)).toBe('3')
    expect(result.expression).toBe('12 ÷ 4 =')
    expect(result.request).toBeNull()
    expect(press('× 5 =', result).request).toEqual({ op: 'multiply', a: 3, b: 5 })
  })

  it('formats the result but keeps its full precision', () => {
    const result = reducer(press('. 1 + . 2 ='), resolved(0.1 + 0.2))
    expect(displayValue(result)).toBe('0.3')
    expect(press('+ 1 =', result).request).toEqual({ op: 'add', a: 0.1 + 0.2, b: 1 })
  })

  it('starts a new calculation when a digit follows a result', () => {
    const state = press('7', reducer(press('2 + 3 ='), resolved(5)))
    expect(state.entry).toBe('7')
    expect(state.expression).toBe('')
    expect(press('=', state).request).toBeNull()
  })

  it('replaces an operator pressed right after another', () => {
    const state = press('5 + × −')
    expect(state.operator).toBe('subtract')
    expect(state.expression).toBe('5 −')
    expect(press('2 =', state).request).toEqual({ op: 'subtract', a: 5, b: 2 })
  })

  it('reads % as "a% of b"', () => {
    expect(press('1 0 %').expression).toBe('10 % of')
    expect(press('1 0 % 2 0 0 =').request).toEqual({ op: 'percentage', a: 10, b: 200 })
    expect(reducer(press('1 0 % 2 0 0 ='), resolved(20)).expression).toBe('10 % of 200 =')
  })

  it('sends a negative b', () => {
    expect(press('2 ^ 3 ± =').request).toEqual({ op: 'power', a: 2, b: -3 })
  })
})

describe('chaining', () => {
  it('computes the pending operation before applying the new operator', () => {
    const busy = press('2 + 3 ×')
    expect(busy.request).toEqual({ op: 'add', a: 2, b: 3, then: 'multiply' })

    const state = reducer(busy, resolved(5))
    expect(state.expression).toBe('5 ×')
    expect(displayValue(state)).toBe('5')
    expect(state.request).toBeNull()
    expect(press('4 =', state).request).toEqual({ op: 'multiply', a: 5, b: 4 })
  })

  it('lets the operator be replaced after a chained result', () => {
    const state = press('÷', reducer(press('2 + 3 ×'), resolved(5)))
    expect(state.expression).toBe('5 ÷')
  })
})

describe('square root', () => {
  it('applies to the number on the display', () => {
    expect(press('9 √').request).toEqual({ op: 'sqrt', a: 9 })
    const state = reducer(press('9 √'), resolved(3))
    expect(displayValue(state)).toBe('3')
    expect(state.expression).toBe('√(9) =')
  })

  it('applies to a result', () => {
    const result = reducer(press('8 + 8 ='), resolved(16))
    expect(press('√', result).request).toEqual({ op: 'sqrt', a: 16 })
  })

  it('replaces b and keeps the pending operation', () => {
    const state = reducer(press('1 0 + 9 √'), resolved(3))
    expect(state.expression).toBe('10 +')
    expect(displayValue(state)).toBe('3')
    expect(press('=', state).request).toEqual({ op: 'add', a: 10, b: 3 })
  })

  it('starts a new b when a digit follows the root', () => {
    const state = press('4', reducer(press('1 0 + 9 √'), resolved(3)))
    expect(press('=', state).request).toEqual({ op: 'add', a: 10, b: 4 })
  })

  it('applies to a right after an operator, and the root becomes b', () => {
    expect(press('9 + √').request).toEqual({ op: 'sqrt', a: 9 })
    const state = reducer(press('9 + √'), resolved(3))
    expect(state.expression).toBe('9 +')
    expect(displayValue(state)).toBe('3')
    expect(press('=', state).request).toEqual({ op: 'add', a: 9, b: 3 })
  })

  it('does nothing before a number is entered', () => {
    expect(press('√')).toEqual(initialState)
  })
})

describe('nothing to do', () => {
  it('ignores operators before a number is entered', () => {
    expect(press('+')).toEqual(initialState)
  })

  it('ignores = with no pending operation', () => {
    expect(press('5 =')).toEqual(press('5'))
    expect(press('=')).toEqual(initialState)
  })

  it('ignores = until b is entered', () => {
    expect(press('5 + =').request).toBeNull()
  })

  it('ignores answers when no request is in flight', () => {
    const state = press('5')
    expect(reducer(state, resolved(1))).toBe(state)
    expect(reducer(state, failed('OVERFLOW'))).toBe(state)
  })
})

describe('clear', () => {
  it('resets everything', () => {
    expect(press('1 2 + 3 AC')).toEqual(initialState)
  })
})

describe('errors', () => {
  const divisionByZero = reducer(press('1 0 ÷ 0 ='), failed('DIVISION_BY_ZERO'))

  it('shows the message and the failed calculation', () => {
    expect(displayValue(divisionByZero)).toBe('Cannot divide by zero')
    expect(divisionByZero.expression).toBe('10 ÷ 0 =')
    expect(divisionByZero.request).toBeNull()
  })

  it('maps each code to plain words', () => {
    const cases: [string, string][] = [
      ['NEGATIVE_SQRT', 'Invalid input for √'],
      ['OVERFLOW', 'Number too large'],
      ['UNDEFINED_RESULT', 'Result is undefined'],
      ['NETWORK_ERROR', "Can't reach the server"],
    ]
    for (const [code, message] of cases) {
      expect(displayValue(reducer(press('4 ± √'), failed(code)))).toBe(message)
    }
  })

  it('describes a failed square root', () => {
    expect(reducer(press('4 ± √'), failed('NEGATIVE_SQRT')).expression).toBe('√(-4) =')
  })

  it('describes a failed chained calculation', () => {
    expect(reducer(press('1 ÷ 0 +'), failed('DIVISION_BY_ZERO')).expression).toBe('1 ÷ 0 =')
  })

  it('starts a new calculation with the next digit or point', () => {
    const state = press('7', divisionByZero)
    expect(displayValue(state)).toBe('7')
    expect(state.error).toBeNull()
    expect(state.expression).toBe('')
    expect(press('.', divisionByZero).entry).toBe('0.')
  })

  it('ignores operators, =, √, ± and ⌫ until then', () => {
    for (const key of ['+', '=', '√', '±', '⌫']) {
      expect(press(key, divisionByZero)).toEqual(divisionByZero)
    }
  })

  it('is reset by AC', () => {
    expect(press('AC', divisionByZero)).toEqual(initialState)
  })
})

describe('display', () => {
  it('shows typed input as typed', () => {
    expect(displayValue(press('1 .'))).toBe('1.')
    expect(displayValue(press('0 . 1 0'))).toBe('0.10')
  })

  it('formats results', () => {
    const result = reducer(press('1 ÷ 3 ='), resolved(1 / 3))
    expect(displayValue(result)).toBe(format(1 / 3))
    expect(displayValue(reducer(press('9 × 9 ='), resolved(1e21)))).toBe('1e+21')
  })
})
