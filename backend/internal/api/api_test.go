package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func newServer() *http.ServeMux {
	mux := http.NewServeMux()
	Register(mux)
	return mux
}

func do(t *testing.T, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	rec := httptest.NewRecorder()
	newServer().ServeHTTP(rec, req)
	return rec
}

// decode parses the response body strictly: unknown fields fail the test.
func decode[T any](t *testing.T, rec *httptest.ResponseRecorder) T {
	t.Helper()
	if ct := rec.Header().Get("Content-Type"); ct != "application/json" {
		t.Fatalf("Content-Type = %q, want application/json", ct)
	}
	var v T
	dec := json.NewDecoder(rec.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(&v); err != nil {
		t.Fatalf("decoding response %q: %v", rec.Body.String(), err)
	}
	return v
}

type resultBody struct {
	Result *float64 `json:"result"`
}

type errorBody struct {
	Error *struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	} `json:"error"`
}

func TestOperationsSucceed(t *testing.T) {
	cases := []struct {
		path, body string
		want       float64
	}{
		{"/api/v1/add", `{"a": 2, "b": 3}`, 5},
		{"/api/v1/subtract", `{"a": 2, "b": 3}`, -1},
		{"/api/v1/multiply", `{"a": 2, "b": 3}`, 6},
		{"/api/v1/divide", `{"a": 10, "b": 4}`, 2.5},
		{"/api/v1/power", `{"a": 2, "b": 10}`, 1024},
		{"/api/v1/percentage", `{"a": 10, "b": 200}`, 20},
		{"/api/v1/sqrt", `{"a": 16}`, 4},
		{"/api/v1/add", `{"a": 0, "b": 0}`, 0},
		{"/api/v1/add", `{"a": 0.1, "b": 0.2}`, 0.30000000000000004},
		{"/api/v1/multiply", `{"a": -1.5e300, "b": 2}`, -3e300},
		{"/api/v1/divide", `{"b": 4, "a": 1}`, 0.25},
	}
	for _, tc := range cases {
		t.Run(tc.path+" "+tc.body, func(t *testing.T) {
			rec := do(t, http.MethodPost, tc.path, tc.body)
			if rec.Code != http.StatusOK {
				t.Fatalf("status = %d, want 200; body %s", rec.Code, rec.Body)
			}
			got := decode[resultBody](t, rec)
			if got.Result == nil || *got.Result != tc.want {
				t.Errorf("result = %v, want %v", got.Result, tc.want)
			}
		})
	}
}

func TestErrors(t *testing.T) {
	cases := []struct {
		name, path, body string
		status           int
		code             string
	}{
		{"empty body", "/api/v1/add", ``, 400, "INVALID_JSON"},
		{"malformed JSON", "/api/v1/add", `{"a": 2,`, 400, "INVALID_JSON"},
		{"trailing data", "/api/v1/add", `{"a": 2, "b": 3} {}`, 400, "INVALID_JSON"},
		{"array body", "/api/v1/add", `[2, 3]`, 400, "INVALID_JSON"},
		{"null body", "/api/v1/add", `null`, 400, "INVALID_JSON"},
		{"string operand", "/api/v1/add", `{"a": "abc", "b": 3}`, 400, "INVALID_JSON"},
		{"numeric string operand", "/api/v1/add", `{"a": 2, "b": "3"}`, 400, "INVALID_JSON"},
		{"boolean operand", "/api/v1/sqrt", `{"a": true}`, 400, "INVALID_JSON"},
		{"operand out of float64 range", "/api/v1/add", `{"a": 1e400, "b": 1}`, 400, "INVALID_JSON"},
		{"unknown field", "/api/v1/add", `{"a": 2, "b": 3, "c": 4}`, 400, "UNKNOWN_FIELD"},
		{"field names are case sensitive", "/api/v1/add", `{"A": 2, "b": 3}`, 400, "UNKNOWN_FIELD"},
		{"missing a", "/api/v1/add", `{"b": 3}`, 400, "MISSING_OPERAND"},
		{"missing b", "/api/v1/add", `{"a": 2}`, 400, "MISSING_OPERAND"},
		{"null b", "/api/v1/divide", `{"a": 2, "b": null}`, 400, "MISSING_OPERAND"},
		{"empty object", "/api/v1/power", `{}`, 400, "MISSING_OPERAND"},
		{"sqrt without a", "/api/v1/sqrt", `{}`, 400, "MISSING_OPERAND"},
		{"sqrt with b", "/api/v1/sqrt", `{"a": 4, "b": 2}`, 400, "UNEXPECTED_OPERAND"},
		{"sqrt with null b", "/api/v1/sqrt", `{"a": 4, "b": null}`, 400, "UNEXPECTED_OPERAND"},
		{"sqrt with non-numeric b", "/api/v1/sqrt", `{"a": 4, "b": "x"}`, 400, "UNEXPECTED_OPERAND"},
		{"unknown operation", "/api/v1/modulo", `{"a": 2, "b": 3}`, 404, "NOT_FOUND"},
		{"unknown API path", "/api/foo", ``, 404, "NOT_FOUND"},
		{"operation without version", "/api/add", `{"a": 2, "b": 3}`, 404, "NOT_FOUND"},
		{"body over 1 KB", "/api/v1/add", `{"a": 2, "b": 3}` + strings.Repeat(" ", 1024), 413, "BODY_TOO_LARGE"},
		{"divide by zero", "/api/v1/divide", `{"a": 1, "b": 0}`, 422, "DIVISION_BY_ZERO"},
		{"zero to a negative power", "/api/v1/power", `{"a": 0, "b": -1}`, 422, "DIVISION_BY_ZERO"},
		{"negative sqrt", "/api/v1/sqrt", `{"a": -4}`, 422, "NEGATIVE_SQRT"},
		{"overflow", "/api/v1/multiply", `{"a": 1e308, "b": 10}`, 422, "OVERFLOW"},
		{"undefined result", "/api/v1/power", `{"a": -8, "b": 0.5}`, 422, "UNDEFINED_RESULT"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec := do(t, http.MethodPost, tc.path, tc.body)
			if rec.Code != tc.status {
				t.Fatalf("status = %d, want %d; body %s", rec.Code, tc.status, rec.Body)
			}
			got := decode[errorBody](t, rec)
			if got.Error == nil || got.Error.Code != tc.code || got.Error.Message == "" {
				t.Errorf("error = %+v, want code %s with a message", got.Error, tc.code)
			}
		})
	}
}

func TestBodyAtLimitIsAccepted(t *testing.T) {
	body := `{"a": 2, "b": 3}`
	body += strings.Repeat(" ", maxBodyBytes-len(body))
	if rec := do(t, http.MethodPost, "/api/v1/add", body); rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200; body %s", rec.Code, rec.Body)
	}
}

func TestWrongMethodIs405(t *testing.T) {
	for _, method := range []string{http.MethodGet, http.MethodPut, http.MethodDelete} {
		rec := do(t, method, "/api/v1/add", "")
		if rec.Code != http.StatusMethodNotAllowed {
			t.Errorf("%s: status = %d, want 405", method, rec.Code)
		}
		if allow := rec.Header().Get("Allow"); allow != http.MethodPost {
			t.Errorf("%s: Allow = %q, want POST", method, allow)
		}
	}
}

func TestHealthz(t *testing.T) {
	rec := do(t, http.MethodGet, "/healthz", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if got := decode[map[string]string](t, rec); got["status"] != "ok" {
		t.Errorf("body = %v, want status ok", got)
	}
}

func TestUnknownCalculatorErrorIs500(t *testing.T) {
	if e := fromCalculator(http.ErrBodyNotAllowed); e.status != 500 || e.code != "INTERNAL_ERROR" {
		t.Errorf("fromCalculator(unknown) = %+v, want 500 INTERNAL_ERROR", e)
	}
}
