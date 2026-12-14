import { format } from '../format'
import { errorMessage } from './errors'
import { OPERATOR_SYMBOLS, type BinaryOperator } from './operations'

/** At most 15 digits per number: beyond that a float64 loses precision. */
export const MAX_DIGITS = 15

/** A calculation for the API. `then` is the operator that triggered a binary one when chaining. */
export type Request =
  | { op: 'sqrt'; a: number }
  | { op: BinaryOperator; a: number; b: number; then?: BinaryOperator }

export interface State {
  /** The number on the main line: as typed, or a full-precision result from the API. */
  entry: string
  /** The user is typing `entry`; otherwise the next digit starts a new number. */
  typing: boolean
  /** `entry` holds a number to operate on, typed or computed (not the initial 0, not `left`). */
  hasEntry: boolean
  /** Left operand and operator of the pending binary operation. */
  left: number | null
  operator: BinaryOperator | null
  /** The small line above the main one: `12 ÷`, `12 ÷ 4 =`. */
  expression: string
  /** The calculation in flight; keys are disabled while it is set. */
  request: Request | null
  error: string | null
}

export type Action =
  | { type: 'digit'; digit: string }
  | { type: 'decimal' }
  | { type: 'toggleSign' }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'operator'; operator: BinaryOperator }
  | { type: 'equals' }
  | { type: 'sqrt' }
  | { type: 'resolved'; result: number }
  | { type: 'failed'; code: string }

export const initialState: State = {
  entry: '0',
  typing: false,
  hasEntry: false,
  left: null,
  operator: null,
  expression: '',
  request: null,
  error: null,
}

export function reducer(state: State, action: Action): State {
  if (state.request !== null) {
    // Busy: only the answer to the request in flight counts.
    if (action.type === 'resolved') return resolve(state, state.request, action.result)
    if (action.type === 'failed') return fail(state.request, action.code)
    return state
  }

  switch (action.type) {
    case 'digit':
      return typeDigit(state, action.digit)
    case 'decimal':
      return typeDecimal(state)
    case 'toggleSign':
      if (!state.hasEntry) return state
      return { ...state, entry: state.entry.startsWith('-') ? state.entry.slice(1) : `-${state.entry}` }
    case 'backspace':
      return backspace(state)
    case 'clear':
      return initialState
    case 'operator':
      return chooseOperator(state, action.operator)
    case 'equals':
      if (state.operator === null || state.left === null || !state.hasEntry) return state
      return { ...state, request: { op: state.operator, a: state.left, b: Number(state.entry) } }
    case 'sqrt':
      // Applies to whatever the display shows, including `a` right after an operator.
      if (!state.hasEntry && state.operator === null) return state
      return { ...state, request: { op: 'sqrt', a: Number(state.entry) } }
    case 'resolved':
    case 'failed':
      return state // no request in flight: a stale answer
  }
}

/** What the main line shows. */
export function displayValue(state: State): string {
  if (state.error !== null) return state.error
  return state.typing ? state.entry : format(Number(state.entry))
}

/** Starts a new number: after an operator it is `b`, otherwise a new calculation. */
function startEntry(state: State, entry: string): State {
  const base = state.error !== null ? initialState : state
  return {
    ...base,
    entry,
    typing: true,
    hasEntry: true,
    expression: base.operator === null ? '' : base.expression,
  }
}

function typeDigit(state: State, digit: string): State {
  if (!/^[0-9]$/.test(digit)) return state
  if (!state.typing) return startEntry(state, digit)

  const { entry } = state
  if (entry === '0' || entry === '-0') return { ...state, entry: entry.slice(0, -1) + digit } // no leading zeros
  if (entry.replace(/\D/g, '').length >= MAX_DIGITS) return state
  return { ...state, entry: entry + digit }
}

function typeDecimal(state: State): State {
  if (!state.typing) return startEntry(state, '0.')
  if (state.entry.includes('.')) return state
  return { ...state, entry: `${state.entry}.` }
}

function backspace(state: State): State {
  if (!state.typing) return state // results and errors are not edited digit by digit
  const entry = state.entry.slice(0, -1)
  if (entry === '' || entry === '-') return { ...state, entry: '0', typing: false, hasEntry: false }
  return { ...state, entry }
}

function chooseOperator(state: State, operator: BinaryOperator): State {
  if (state.operator !== null && state.left !== null) {
    if (!state.hasEntry) {
      // Right after an operator: replace it.
      return { ...state, operator, expression: pendingExpression(state.left, operator) }
    }
    // a, operator and b are all there: compute first, then continue with the new operator.
    return { ...state, request: { op: state.operator, a: state.left, b: Number(state.entry), then: operator } }
  }
  if (!state.hasEntry) return state // nothing entered yet

  const left = Number(state.entry)
  return {
    ...state,
    left,
    operator,
    typing: false,
    hasEntry: false,
    expression: pendingExpression(left, operator),
  }
}

function resolve(state: State, request: Request, result: number): State {
  const entry = String(result)
  if (request.op === 'sqrt') {
    // The root replaces the number it was taken of; a pending operation stays pending.
    return {
      ...state,
      entry,
      typing: false,
      hasEntry: true,
      request: null,
      expression: state.operator === null ? describe(request) : state.expression,
    }
  }
  if (request.then) {
    return {
      ...state,
      entry,
      typing: false,
      hasEntry: false,
      left: result,
      operator: request.then,
      expression: pendingExpression(result, request.then),
      request: null,
    }
  }
  return {
    ...initialState,
    entry,
    hasEntry: true,
    expression: describe(request),
  }
}

function fail(request: Request, code: string): State {
  return { ...initialState, error: errorMessage(code), expression: describe(request) }
}

function pendingExpression(left: number, operator: BinaryOperator): string {
  return `${format(left)} ${OPERATOR_SYMBOLS[operator]}`
}

/** The finished calculation for the expression line: `12 ÷ 4 =`, `√(9) =`. */
function describe(request: Request): string {
  if (request.op === 'sqrt') return `√(${format(request.a)}) =`
  return `${format(request.a)} ${OPERATOR_SYMBOLS[request.op]} ${format(request.b)} =`
}
