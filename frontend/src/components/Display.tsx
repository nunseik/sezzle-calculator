interface DisplayProps {
  expression: string
  value: string
  busy: boolean
}

/** The two display lines: the pending expression and the current number, result or error. */
export function Display({ expression, value, busy }: DisplayProps) {
  return (
    <div className={busy ? 'display busy' : 'display'} aria-busy={busy}>
      <div className="expression" data-testid="expression">
        {expression}
      </div>
      <output className={value.length > 12 ? 'value long' : 'value'} aria-live="polite">
        {value}
      </output>
    </div>
  )
}
