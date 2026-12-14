package calculator

import (
	"errors"
	"math"
	"testing"
)

type binaryCase struct {
	name    string
	a, b    float64
	want    float64
	wantErr error
}

func runBinary(t *testing.T, fn func(a, b float64) (float64, error), cases []binaryCase) {
	t.Helper()
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := fn(tc.a, tc.b)
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("(%g, %g): error = %v, want %v", tc.a, tc.b, err, tc.wantErr)
			}
			if tc.wantErr == nil && got != tc.want {
				t.Errorf("(%g, %g) = %g, want %g", tc.a, tc.b, got, tc.want)
			}
		})
	}
}

func TestAdd(t *testing.T) {
	runBinary(t, Add, []binaryCase{
		{name: "integers", a: 2, b: 3, want: 5},
		{name: "zeros", a: 0, b: 0, want: 0},
		{name: "negatives", a: -2, b: -3, want: -5},
		{name: "mixed signs", a: -2, b: 3, want: 1},
		{name: "decimals are not rounded", a: 0.1, b: 0.2, want: 0.30000000000000004},
		{name: "very small", a: 5e-324, b: 5e-324, want: 1e-323},
		{name: "max plus small stays finite", a: math.MaxFloat64, b: 1, want: math.MaxFloat64},
		{name: "overflow", a: math.MaxFloat64, b: math.MaxFloat64, wantErr: ErrOverflow},
		{name: "negative overflow", a: -math.MaxFloat64, b: -math.MaxFloat64, wantErr: ErrOverflow},
		{name: "infinite input", a: math.Inf(1), b: 1, wantErr: ErrOverflow},
		{name: "opposite infinities", a: math.Inf(1), b: math.Inf(-1), wantErr: ErrUndefinedResult},
	})
}

func TestSubtract(t *testing.T) {
	runBinary(t, Subtract, []binaryCase{
		{name: "integers", a: 2, b: 3, want: -1},
		{name: "zeros", a: 0, b: 0, want: 0},
		{name: "negatives", a: -2, b: -3, want: 1},
		{name: "decimals are not rounded", a: 0.3, b: 0.1, want: 0.19999999999999998},
		{name: "very small", a: 1e-300, b: 1e-300, want: 0},
		{name: "overflow", a: -math.MaxFloat64, b: math.MaxFloat64, wantErr: ErrOverflow},
	})
}

func TestMultiply(t *testing.T) {
	runBinary(t, Multiply, []binaryCase{
		{name: "integers", a: 2, b: 3, want: 6},
		{name: "by zero", a: 123, b: 0, want: 0},
		{name: "negatives", a: -2, b: -3, want: 6},
		{name: "mixed signs", a: -2, b: 3, want: -6},
		{name: "decimals", a: 1.5, b: 0.5, want: 0.75},
		{name: "underflow to zero", a: 1e-200, b: 1e-200, want: 0},
		{name: "overflow", a: 1e308, b: 10, wantErr: ErrOverflow},
		{name: "negative overflow", a: -1e308, b: 10, wantErr: ErrOverflow},
		{name: "zero times infinity", a: 0, b: math.Inf(1), wantErr: ErrUndefinedResult},
	})
}

func TestDivide(t *testing.T) {
	runBinary(t, Divide, []binaryCase{
		{name: "exact", a: 10, b: 4, want: 2.5},
		{name: "zero dividend", a: 0, b: 5, want: 0},
		{name: "negatives", a: -9, b: -3, want: 3},
		{name: "mixed signs", a: 9, b: -3, want: -3},
		{name: "repeating decimal", a: 1, b: 3, want: 1.0 / 3},
		{name: "very small", a: 1e-300, b: 1e10, want: 1e-310},
		{name: "by zero", a: 1, b: 0, wantErr: ErrDivisionByZero},
		{name: "zero by zero", a: 0, b: 0, wantErr: ErrDivisionByZero},
		{name: "by negative zero", a: 1, b: math.Copysign(0, -1), wantErr: ErrDivisionByZero},
		{name: "overflow", a: 1e308, b: 0.1, wantErr: ErrOverflow},
	})
}

func TestPower(t *testing.T) {
	runBinary(t, Power, []binaryCase{
		{name: "integer", a: 2, b: 10, want: 1024},
		{name: "zero exponent", a: 5, b: 0, want: 1},
		{name: "zero to zero", a: 0, b: 0, want: 1},
		{name: "zero to positive", a: 0, b: 3, want: 0},
		{name: "negative exponent", a: 2, b: -2, want: 0.25},
		{name: "fractional exponent", a: 9, b: 0.5, want: 3},
		{name: "negative base integer exponent", a: -2, b: 3, want: -8},
		{name: "underflow to zero", a: 10, b: -400, want: 0},
		{name: "zero to negative", a: 0, b: -1, wantErr: ErrDivisionByZero},
		{name: "negative zero to negative", a: math.Copysign(0, -1), b: -2, wantErr: ErrDivisionByZero},
		{name: "negative base fractional exponent", a: -8, b: 1.0 / 3, wantErr: ErrUndefinedResult},
		{name: "overflow", a: 10, b: 309, wantErr: ErrOverflow},
		{name: "negative overflow", a: -10, b: 309, wantErr: ErrOverflow},
	})
}

func TestPercentage(t *testing.T) {
	runBinary(t, Percentage, []binaryCase{
		{name: "ten percent of 200", a: 10, b: 200, want: 20},
		{name: "exact for decimals that 0.07 would round", a: 7, b: 300, want: 21},
		{name: "zero percent", a: 0, b: 500, want: 0},
		{name: "of zero", a: 50, b: 0, want: 0},
		{name: "negative", a: -10, b: 200, want: -20},
		{name: "over a hundred percent", a: 150, b: 40, want: 60},
		{name: "intermediate overflow still fits", a: 1e10, b: 1e300, want: 1e308},
		{name: "overflow", a: 1e308, b: 1e10, wantErr: ErrOverflow},
	})
}

func TestSqrt(t *testing.T) {
	cases := []struct {
		name    string
		a       float64
		want    float64
		wantErr error
	}{
		{name: "perfect square", a: 16, want: 4},
		{name: "zero", a: 0, want: 0},
		{name: "irrational", a: 2, want: math.Sqrt2},
		{name: "very large", a: math.MaxFloat64, want: math.Sqrt(math.MaxFloat64)},
		{name: "very small", a: 1e-300, want: 1e-150},
		{name: "negative", a: -4, wantErr: ErrNegativeSqrt},
		{name: "tiny negative", a: -1e-300, wantErr: ErrNegativeSqrt},
		{name: "infinite input", a: math.Inf(1), wantErr: ErrOverflow},
		{name: "NaN input", a: math.NaN(), wantErr: ErrUndefinedResult},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := Sqrt(tc.a)
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("Sqrt(%g): error = %v, want %v", tc.a, err, tc.wantErr)
			}
			if tc.wantErr == nil && got != tc.want {
				t.Errorf("Sqrt(%g) = %g, want %g", tc.a, got, tc.want)
			}
		})
	}
}
