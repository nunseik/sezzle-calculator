/** Plain-words messages for the display, keyed by the API error code. */
const MESSAGES: Record<string, string> = {
  DIVISION_BY_ZERO: 'Cannot divide by zero',
  NEGATIVE_SQRT: 'Invalid input for √',
  OVERFLOW: 'Number too large',
  UNDEFINED_RESULT: 'Result is undefined',
  NETWORK_ERROR: "Can't reach the server",
  // The keypad never builds these requests; they still get a clear message.
  INVALID_JSON: 'Invalid number',
  UNKNOWN_FIELD: 'Invalid request',
  MISSING_OPERAND: 'Missing number',
  UNEXPECTED_OPERAND: 'Too many numbers',
  NOT_FOUND: 'Operation not available',
  BODY_TOO_LARGE: 'Request too large',
}

export function errorMessage(code: string): string {
  return Object.hasOwn(MESSAGES, code) ? MESSAGES[code] : 'Something went wrong'
}
