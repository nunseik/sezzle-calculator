// Package api exposes package calculator over HTTP: one POST endpoint per operation under
// /api/v1, a health check, and JSON errors for everything that goes wrong.
package api

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"maps"
	"net/http"
	"slices"
	"strings"

	"github.com/nunseik/sezzle-calculator/backend/internal/calculator"
)

const (
	apiPrefix = "/api/v1/"
	// maxBodyBytes caps request bodies at 1 KB; {"a": …, "b": …} needs far less.
	maxBodyBytes = 1024
)

// operation is one endpoint. Unary operations take only "a"; b is then always 0.
type operation struct {
	unary bool
	apply func(a, b float64) (float64, error)
}

var operations = map[string]operation{
	"add":        {apply: calculator.Add},
	"subtract":   {apply: calculator.Subtract},
	"multiply":   {apply: calculator.Multiply},
	"divide":     {apply: calculator.Divide},
	"power":      {apply: calculator.Power},
	"percentage": {apply: calculator.Percentage},
	"sqrt":       {unary: true, apply: func(a, _ float64) (float64, error) { return calculator.Sqrt(a) }},
}

// Register adds the API routes to mux.
func Register(mux *http.ServeMux) {
	for name, op := range operations {
		mux.HandleFunc("POST "+apiPrefix+name, func(w http.ResponseWriter, r *http.Request) {
			handleOperation(w, r, name, op)
		})
	}
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("/api/", handleUnmatched)
}

func handleOperation(w http.ResponseWriter, r *http.Request, name string, op operation) {
	a, b, apiErr := readOperands(w, r, name, op.unary)
	if apiErr != nil {
		writeError(w, *apiErr)
		return
	}
	result, err := op.apply(a, b)
	if err != nil {
		writeError(w, fromCalculator(err))
		return
	}
	writeJSON(w, http.StatusOK, map[string]float64{"result": result})
}

// handleUnmatched answers every /api/ request no operation route took. A method-less pattern
// outranks net/http's automatic 405, so a known path with the wrong method gets that 405 here.
func handleUnmatched(w http.ResponseWriter, r *http.Request) {
	name, underPrefix := strings.CutPrefix(r.URL.Path, apiPrefix)
	if _, known := operations[name]; underPrefix && known {
		w.Header().Set("Allow", http.MethodPost)
		http.Error(w, http.StatusText(http.StatusMethodNotAllowed), http.StatusMethodNotAllowed)
		return
	}
	writeError(w, apiError{http.StatusNotFound, "NOT_FOUND", fmt.Sprintf("no endpoint at %s", r.URL.Path)})
}

// readOperands reads and validates the JSON body. A required operand that is missing or null
// is an error, never read as 0.
func readOperands(w http.ResponseWriter, r *http.Request, name string, unary bool) (a, b float64, _ *apiError) {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	if err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			return 0, 0, &apiError{http.StatusRequestEntityTooLarge, "BODY_TOO_LARGE",
				fmt.Sprintf("request body must be at most %d bytes", maxErr.Limit)}
		}
		return 0, 0, badRequest("INVALID_JSON", "could not read the request body")
	}

	var fields map[string]json.RawMessage
	if err := json.Unmarshal(body, &fields); err != nil || fields == nil {
		return 0, 0, badRequest("INVALID_JSON", `request body must be a JSON object such as {"a": 2, "b": 3}`)
	}
	for _, key := range slices.Sorted(maps.Keys(fields)) {
		if key != "a" && key != "b" {
			return 0, 0, badRequest("UNKNOWN_FIELD", fmt.Sprintf(`unknown field %q: only "a" and "b" are allowed`, key))
		}
	}

	pa, apiErr := operand(fields, "a")
	if apiErr != nil {
		return 0, 0, apiErr
	}
	if pa == nil {
		return 0, 0, badRequest("MISSING_OPERAND", `missing operand "a"`)
	}
	if unary {
		// Any "b" counts as sent, even null.
		if _, sent := fields["b"]; sent {
			return 0, 0, badRequest("UNEXPECTED_OPERAND", fmt.Sprintf(`%s takes only "a"`, name))
		}
		return *pa, 0, nil
	}

	pb, apiErr := operand(fields, "b")
	if apiErr != nil {
		return 0, 0, apiErr
	}
	if pb == nil {
		return 0, 0, badRequest("MISSING_OPERAND", `missing operand "b"`)
	}
	return *pa, *pb, nil
}

// operand decodes one field: nil when it is absent or null.
func operand(fields map[string]json.RawMessage, key string) (*float64, *apiError) {
	raw, ok := fields[key]
	if !ok {
		return nil, nil
	}
	var v *float64
	if err := json.Unmarshal(raw, &v); err != nil {
		return nil, badRequest("INVALID_JSON", fmt.Sprintf("%q must be a number between -1.8e308 and 1.8e308", key))
	}
	return v, nil
}

func badRequest(code, message string) *apiError {
	return &apiError{http.StatusBadRequest, code, message}
}

func writeError(w http.ResponseWriter, e apiError) {
	type body struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	}
	writeJSON(w, e.status, map[string]body{"error": {e.code, e.message}})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	// The values written here always encode; a failure means the client went away.
	_ = json.NewEncoder(w).Encode(v)
}
