import type { Action } from '../calculator/reducer'

interface Key {
  label: string
  /** Accessible name, when the label alone is a symbol. */
  name?: string
  action: Action
  className?: string
}

const digit = (d: string): Key => ({ label: d, action: { type: 'digit', digit: d } })

// Laid out on a 4-column grid; AC and = span two cells.
const KEYS: Key[] = [
  { label: 'AC', name: 'all clear', action: { type: 'clear' }, className: 'function wide' },
  { label: '⌫', name: 'delete', action: { type: 'backspace' }, className: 'function' },
  { label: '÷', name: 'divide', action: { type: 'operator', operator: 'divide' }, className: 'operator' },
  { label: '√', name: 'square root', action: { type: 'sqrt' }, className: 'function' },
  { label: 'xʸ', name: 'power', action: { type: 'operator', operator: 'power' }, className: 'function' },
  { label: '%', name: 'percent of', action: { type: 'operator', operator: 'percentage' }, className: 'function' },
  { label: '×', name: 'multiply', action: { type: 'operator', operator: 'multiply' }, className: 'operator' },
  digit('7'),
  digit('8'),
  digit('9'),
  { label: '−', name: 'subtract', action: { type: 'operator', operator: 'subtract' }, className: 'operator' },
  digit('4'),
  digit('5'),
  digit('6'),
  { label: '+', name: 'add', action: { type: 'operator', operator: 'add' }, className: 'operator' },
  digit('1'),
  digit('2'),
  digit('3'),
  { label: '=', name: 'equals', action: { type: 'equals' }, className: 'equals tall' },
  { label: '±', name: 'toggle sign', action: { type: 'toggleSign' } },
  digit('0'),
  { label: '.', name: 'decimal point', action: { type: 'decimal' } },
]

interface KeypadProps {
  disabled: boolean
  onPress: (action: Action) => void
}

export function Keypad({ disabled, onPress }: KeypadProps) {
  return (
    <div className="keypad">
      {KEYS.map((key) => (
        <button
          key={key.label}
          type="button"
          className={key.className ? `key ${key.className}` : 'key'}
          aria-label={key.name}
          disabled={disabled}
          onClick={() => onPress(key.action)}
        >
          {key.label}
        </button>
      ))}
    </div>
  )
}
