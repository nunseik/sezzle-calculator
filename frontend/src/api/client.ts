import type { BinaryOperator, Operation } from '../calculator/operations'

/** Requests that take longer than this fail as a NETWORK_ERROR, so the keypad never stays disabled. */
const TIMEOUT_MS = 10_000

/** An error from the API, carrying the server's code and message, or NETWORK_ERROR. */
export class ApiError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

/** Calls the endpoint for `op` and returns its result, or throws an ApiError. */
export function calculate(op: 'sqrt', a: number): Promise<number>
export function calculate(op: BinaryOperator, a: number, b: number): Promise<number>
export async function calculate(op: Operation, a: number, b?: number): Promise<number> {
  let response: Response
  try {
    response = await fetch(`/api/v1/${op}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(op === 'sqrt' ? { a } : { a, b }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw new ApiError('NETWORK_ERROR', 'could not reach the server')
  }

  const data: unknown = await response.json().catch(() => null)
  if (response.ok && isResult(data)) return data.result
  if (!response.ok && isErrorBody(data)) throw new ApiError(data.error.code, data.error.message)
  // Not an answer from the API (e.g. a proxy error page): the API itself was not reached.
  throw new ApiError('NETWORK_ERROR', `unexpected response from the server (HTTP ${response.status})`)
}

function isResult(data: unknown): data is { result: number } {
  return typeof data === 'object' && data !== null && 'result' in data && typeof data.result === 'number'
}

function isErrorBody(data: unknown): data is { error: { code: string; message: string } } {
  if (typeof data !== 'object' || data === null || !('error' in data)) return false
  const { error } = data
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string'
  )
}
