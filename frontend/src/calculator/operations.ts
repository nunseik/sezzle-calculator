/** Operations that take two operands, named after their API endpoints. */
export type BinaryOperator = 'add' | 'subtract' | 'multiply' | 'divide' | 'power' | 'percentage'

/** Every operation the API offers. */
export type Operation = BinaryOperator | 'sqrt'

/** How each binary operator reads on the expression line: `10 % of 200`. */
export const OPERATOR_SYMBOLS: Record<BinaryOperator, string> = {
  add: '+',
  subtract: '−',
  multiply: '×',
  divide: '÷',
  power: '^',
  percentage: '% of',
}
