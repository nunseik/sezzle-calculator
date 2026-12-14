// Package calculator implements the arithmetic behind the API as pure functions over float64.
package calculator

import (
	"errors"
	"math"
)

// Sentinel errors, matched by callers with errors.Is.
var (
	ErrDivisionByZero  = errors.New("division by zero")
	ErrNegativeSqrt    = errors.New("square root of a negative number")
	ErrOverflow        = errors.New("result is too large")
	ErrUndefinedResult = errors.New("result is undefined")
)

// Add returns a + b.
func Add(a, b float64) (float64, error) { return check(a + b) }

// Subtract returns a - b.
func Subtract(a, b float64) (float64, error) { return check(a - b) }

// Multiply returns a × b.
func Multiply(a, b float64) (float64, error) { return check(a * b) }

// Divide returns a ÷ b, or ErrDivisionByZero when b is 0.
func Divide(a, b float64) (float64, error) {
	if b == 0 {
		return 0, ErrDivisionByZero
	}
	return check(a / b)
}

// Power returns a raised to b. Zero to a negative power is a division by zero; a NaN result
// (a negative base with a fractional exponent) is ErrUndefinedResult.
func Power(a, b float64) (float64, error) {
	if a == 0 && b < 0 {
		return 0, ErrDivisionByZero
	}
	return check(math.Pow(a, b))
}

// Sqrt returns the square root of a, or ErrNegativeSqrt when a is negative.
func Sqrt(a float64) (float64, error) {
	if a < 0 {
		return 0, ErrNegativeSqrt
	}
	return check(math.Sqrt(a))
}

// Percentage returns a% of b, that is a × b ÷ 100.
func Percentage(a, b float64) (float64, error) {
	r := a * b / 100
	if math.IsInf(r, 0) {
		// a × b overflowed, but the percentage itself may still fit: divide first.
		r = a / 100 * b
	}
	return check(r)
}

// check turns the special float64 values into errors so they never reach a caller as a result.
func check(r float64) (float64, error) {
	switch {
	case math.IsInf(r, 0):
		return 0, ErrOverflow
	case math.IsNaN(r):
		return 0, ErrUndefinedResult
	}
	return r, nil
}
