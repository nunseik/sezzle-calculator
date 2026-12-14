import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, calculate } from './client'

function mockFetch(response: Response | Error) {
  const fetchMock = vi.fn(() => (response instanceof Error ? Promise.reject(response) : Promise.resolve(response)))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** The URL and parsed JSON body of the one fetch call made. */
function sentRequest(fetchMock: ReturnType<typeof mockFetch>) {
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
  expect(init.method).toBe('POST')
  expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
  return { url, body: JSON.parse(init.body as string) as unknown }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('calculate', () => {
  it.each([
    ['add', '/api/v1/add'],
    ['subtract', '/api/v1/subtract'],
    ['multiply', '/api/v1/multiply'],
    ['divide', '/api/v1/divide'],
    ['power', '/api/v1/power'],
    ['percentage', '/api/v1/percentage'],
  ] as const)('posts a and b for %s to %s', async (op, path) => {
    const fetchMock = mockFetch(json({ result: 42 }))
    await expect(calculate(op, 2, -3.5)).resolves.toBe(42)
    expect(sentRequest(fetchMock)).toEqual({ url: path, body: { a: 2, b: -3.5 } })
  })

  it('posts only a for sqrt', async () => {
    const fetchMock = mockFetch(json({ result: 4 }))
    await expect(calculate('sqrt', 16)).resolves.toBe(4)
    expect(sentRequest(fetchMock)).toEqual({ url: '/api/v1/sqrt', body: { a: 16 } })
  })

  it('returns a result of 0', async () => {
    mockFetch(json({ result: 0 }))
    await expect(calculate('subtract', 2, 2)).resolves.toBe(0)
  })

  it("throws an ApiError with the server's code and message", async () => {
    mockFetch(json({ error: { code: 'DIVISION_BY_ZERO', message: 'cannot divide by zero' } }, 422))
    const error = await calculate('divide', 1, 0).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ code: 'DIVISION_BY_ZERO', message: 'cannot divide by zero' })
  })

  it('turns a network failure into NETWORK_ERROR', async () => {
    mockFetch(new TypeError('Failed to fetch'))
    await expect(calculate('add', 1, 2)).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('turns a response that is not from the API into NETWORK_ERROR', async () => {
    mockFetch(new Response('<html>Bad Gateway</html>', { status: 502 }))
    await expect(calculate('add', 1, 2)).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('rejects a success response without a numeric result', async () => {
    mockFetch(json({ result: 'five' }))
    await expect(calculate('add', 2, 3)).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('rejects an error response with a malformed error body', async () => {
    mockFetch(json({ error: { code: 42 } }, 400))
    await expect(calculate('add', 2, 3)).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('aborts after 10 seconds without an answer, as a NETWORK_ERROR', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    // A server that never answers: fetch only settles when its signal aborts.
    const controller = new AbortController()
    timeout.mockReturnValue(controller.signal)
    const fetchMock = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(init.signal?.reason))),
    )
    vi.stubGlobal('fetch', fetchMock)

    const outcome = calculate('add', 1, 2)
    expect(timeout).toHaveBeenCalledWith(10_000)
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal)

    controller.abort(new DOMException('The operation timed out.', 'TimeoutError'))
    await expect(outcome).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    timeout.mockRestore()
  })
})
