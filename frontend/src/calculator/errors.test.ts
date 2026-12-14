import { describe, expect, it } from 'vitest'
import { errorMessage } from './errors'

describe('errorMessage', () => {
  it.each([
    ['DIVISION_BY_ZERO', 'Cannot divide by zero'],
    ['NEGATIVE_SQRT', 'Invalid input for √'],
    ['OVERFLOW', 'Number too large'],
    ['UNDEFINED_RESULT', 'Result is undefined'],
    ['NETWORK_ERROR', "Can't reach the server"],
    ['INVALID_JSON', 'Invalid number'],
    ['UNKNOWN_FIELD', 'Invalid request'],
    ['MISSING_OPERAND', 'Missing number'],
    ['UNEXPECTED_OPERAND', 'Too many numbers'],
    ['NOT_FOUND', 'Operation not available'],
    ['BODY_TOO_LARGE', 'Request too large'],
  ])('maps %s to "%s"', (code, message) => {
    expect(errorMessage(code)).toBe(message)
  })

  it('falls back for unknown codes, including Object.prototype names', () => {
    expect(errorMessage('HTTP_ERROR')).toBe('Something went wrong')
    expect(errorMessage('toString')).toBe('Something went wrong')
  })
})
