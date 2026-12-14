import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Calculator } from './Calculator'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function mockFetch(...responses: (Response | Error)[]) {
  const fetchMock = vi.fn()
  for (const r of responses) {
    fetchMock.mockImplementationOnce(() => (r instanceof Error ? Promise.reject(r) : Promise.resolve(r)))
  }
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Clicks keys by accessible name: digits by label, the rest by aria-label. */
function click(...names: string[]) {
  for (const name of names) fireEvent.click(screen.getByRole('button', { name }))
}

const display = () => screen.getByRole('status')
const expression = () => screen.getByTestId('expression')

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Calculator', () => {
  it('computes 12 ÷ 4 = 3 through the API', async () => {
    const fetchMock = mockFetch(json({ result: 3 }))
    render(<Calculator />)

    click('1', '2', 'divide')
    expect(expression().textContent).toBe('12 ÷')
    click('4', 'equals')

    await waitFor(() => expect(display().textContent).toBe('3'))
    expect(expression().textContent).toBe('12 ÷ 4 =')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v1/divide')
    expect(JSON.parse(init.body as string)).toEqual({ a: 12, b: 4 })
  })

  it('shows a division by zero in plain words', async () => {
    mockFetch(json({ error: { code: 'DIVISION_BY_ZERO', message: 'cannot divide by zero' } }, 422))
    render(<Calculator />)

    click('1', 'divide', '0', 'equals')

    await waitFor(() => expect(display().textContent).toBe('Cannot divide by zero'))
    click('7')
    expect(display().textContent).toBe('7')
  })

  it("shows Can't reach the server on a network failure and re-enables the keys", async () => {
    mockFetch(new TypeError('Failed to fetch'))
    render(<Calculator />)

    click('2', 'add', '3', 'equals')
    expect(screen.getByRole('button', { name: 'equals' }).hasAttribute('disabled')).toBe(true)

    await waitFor(() => expect(display().textContent).toBe("Can't reach the server"))
    expect(screen.getByRole('button', { name: 'equals' }).hasAttribute('disabled')).toBe(false)
  })

  it('disables every key and marks the display busy while a request is in flight', async () => {
    let answer: (r: Response) => void = () => {}
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))))
    render(<Calculator />)

    click('9', 'square root')
    for (const button of screen.getAllByRole('button')) expect(button.hasAttribute('disabled')).toBe(true)
    expect(display().parentElement?.getAttribute('aria-busy')).toBe('true')

    answer(json({ result: 3 }))
    await waitFor(() => expect(display().textContent).toBe('3'))
    for (const button of screen.getAllByRole('button')) expect(button.hasAttribute('disabled')).toBe(false)
  })

  it('chains: 2 + 3 × shows 5 ×', async () => {
    const fetchMock = mockFetch(json({ result: 5 }), json({ result: 20 }))
    render(<Calculator />)

    click('2', 'add', '3', 'multiply')
    await waitFor(() => expect(expression().textContent).toBe('5 ×'))
    expect(display().textContent).toBe('5')

    click('4', 'equals')
    await waitFor(() => expect(display().textContent).toBe('20'))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('accepts the physical keyboard', async () => {
    const fetchMock = mockFetch(json({ result: 1024 }))
    render(<Calculator />)

    for (const key of ['2', '^', '1', '0', 'Enter']) fireEvent.keyDown(window, { key })

    await waitFor(() => expect(display().textContent).toBe('1024'))
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/power')

    fireEvent.keyDown(window, { key: '7' })
    fireEvent.keyDown(window, { key: 'Backspace' })
    expect(display().textContent).toBe('0')
    fireEvent.keyDown(window, { key: '5' })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(display().textContent).toBe('0')
  })

  it('leaves keys with a modifier to the browser', () => {
    render(<Calculator />)
    const event = new KeyboardEvent('keydown', { key: '5', ctrlKey: true, cancelable: true })
    window.dispatchEvent(event)
    expect(display().textContent).toBe('0')
    expect(event.defaultPrevented).toBe(false)
  })

  it('gives every button an accessible name', () => {
    render(<Calculator />)
    const names = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)
    expect(names).toEqual(
      expect.arrayContaining(['divide', 'multiply', 'subtract', 'add', 'power', 'percent of', 'square root']),
    )
    expect(names).toEqual(expect.arrayContaining(['equals', 'all clear', 'delete', 'toggle sign', 'decimal point']))
    expect(names.filter((n) => /^[0-9]$/.test(n ?? ''))).toHaveLength(10)
    expect(names).toHaveLength(22)
  })

  it('announces the display politely', () => {
    render(<Calculator />)
    expect(display().getAttribute('aria-live')).toBe('polite')
  })
})
