package api

import (
	"errors"

	"github.com/nunseik/sezzle-calculator/backend/internal/calculator"
)

// apiError is an error response: its HTTP status and the code and message sent to the client.
type apiError struct {
	status  int
	code    string
	message string
}

// mathErrors maps each calculator error to its error code. Every one is a 422: the request was
// well formed, but the math has no valid answer.
var mathErrors = []struct {
	err     error
	code    string
	message string
}{
	{calculator.ErrDivisionByZero, "DIVISION_BY_ZERO", "cannot divide by zero"},
	{calculator.ErrNegativeSqrt, "NEGATIVE_SQRT", "cannot take the square root of a negative number"},
	{calculator.ErrOverflow, "OVERFLOW", "result is too large to represent"},
	{calculator.ErrUndefinedResult, "UNDEFINED_RESULT", "result is undefined"},
}

// fromCalculator converts an error returned by package calculator into its API error.
func fromCalculator(err error) apiError {
	for _, m := range mathErrors {
		if errors.Is(err, m.err) {
			return apiError{422, m.code, m.message}
		}
	}
	return apiError{500, "INTERNAL_ERROR", "unexpected error"}
}
