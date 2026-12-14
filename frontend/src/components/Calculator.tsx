import { useEffect, useReducer } from 'react'
import { ApiError, calculate } from '../api/client'
import { keyToAction } from '../calculator/keyboard'
import { displayValue, initialState, reducer } from '../calculator/reducer'
import { Display } from './Display'
import { Keypad } from './Keypad'

/** Wires the keypad reducer to the API and the keyboard. */
export function Calculator() {
  const [state, dispatch] = useReducer(reducer, initialState)
  const { request } = state
  const busy = request !== null

  // Send each request the reducer asks for and report back the answer.
  useEffect(() => {
    if (request === null) return
    let active = true
    const call =
      request.op === 'sqrt' ? calculate('sqrt', request.a) : calculate(request.op, request.a, request.b)
    call.then(
      (result) => {
        if (active) dispatch({ type: 'resolved', result })
      },
      (error: unknown) => {
        if (active) dispatch({ type: 'failed', code: error instanceof ApiError ? error.code : 'NETWORK_ERROR' })
      },
    )
    return () => {
      active = false
    }
  }, [request])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return // leave browser shortcuts alone
      const action = keyToAction(event.key)
      if (action === null) return
      // Also stops Enter from clicking a focused button a second time and / from opening quick find.
      event.preventDefault()
      dispatch(action)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="calculator">
      <Display expression={state.expression} value={displayValue(state)} busy={busy} />
      <Keypad disabled={busy} onPress={dispatch} />
    </div>
  )
}
