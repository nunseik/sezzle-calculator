import type { Action } from './reducer'

const KEY_ACTIONS: Record<string, Action> = {
  '.': { type: 'decimal' },
  '+': { type: 'operator', operator: 'add' },
  '-': { type: 'operator', operator: 'subtract' },
  '*': { type: 'operator', operator: 'multiply' },
  '/': { type: 'operator', operator: 'divide' },
  '^': { type: 'operator', operator: 'power' },
  '%': { type: 'operator', operator: 'percentage' },
  '=': { type: 'equals' },
  Enter: { type: 'equals' },
  Backspace: { type: 'backspace' },
  Escape: { type: 'clear' },
}

/** Maps a KeyboardEvent.key to its keypad action, or null for keys the keypad doesn't use. */
export function keyToAction(key: string): Action | null {
  if (/^[0-9]$/.test(key)) return { type: 'digit', digit: key }
  return Object.hasOwn(KEY_ACTIONS, key) ? KEY_ACTIONS[key] : null
}
