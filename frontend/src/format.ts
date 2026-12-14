const SIGNIFICANT_DIGITS = 12

/**
 * Formats a number for the display: at most 12 significant digits, trailing zeros trimmed,
 * exponent notation for very large or very small values. `0.1 + 0.2` shows `0.3`.
 */
export function format(value: number): string {
  if (!Number.isFinite(value)) return String(value)
  if (value === 0) return '0' // also turns -0 into 0

  // toPrecision rounds to 12 significant digits and switches to exponent notation on its own
  // below 1e-6 and from 1e12 up. Only the zeros it pads with need trimming.
  const [mantissa, exponent] = value.toPrecision(SIGNIFICANT_DIGITS).split('e')
  const trimmed = mantissa.includes('.') ? mantissa.replace(/\.?0+$/, '') : mantissa
  return exponent === undefined ? trimmed : `${trimmed}e${exponent}`
}
