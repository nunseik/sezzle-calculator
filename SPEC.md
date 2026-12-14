# Calculator: specification

A full-stack calculator: a React + TypeScript frontend with a classic keypad, backed by a small Go REST service that
performs the arithmetic. Scope follows the Sezzle take-home brief: correctness, clarity and maintainability over extra
features. Suggested effort: 2–4 hours.

## Goals

- Basic operations: add, subtract, multiply, divide.
- Optional operations, included: power, square root, percentage.
- The backend owns all arithmetic and validation; the frontend owns input handling and display.
- Unit tests for both layers, with a coverage report.
- One Dockerfile that runs frontend and backend together.
- A README a reviewer can follow without help.

## Non-goals

Expression parsing (`2 + 3 × 4`), operator precedence, calculation history, persistence, authentication, arbitrary
precision decimals, internationalization.

## Repository layout

```
.
├── backend/                  Go service
│   ├── go.mod                module github.com/nunseik/sezzle-calculator/backend
│   ├── cmd/server/main.go    config, routing, server start, graceful shutdown
│   └── internal/
│       ├── calculator/       pure arithmetic, no HTTP
│       └── api/              HTTP handlers, request validation, JSON errors
├── frontend/                 Vite + React + TypeScript
├── Dockerfile                multi-stage: frontend build, backend build, small runtime image
├── .dockerignore
├── Makefile                  run, test, coverage, docker targets
├── .github/workflows/ci.yml  tests for both layers on every push
├── AGENTS.md                 review rubric Codex uses for the pre-commit logic review
├── README.md
├── PROMPTS.md                the prompts used to build this
└── SPEC.md                   this file
```

## Backend (Go)

### Stack

Go 1.24, standard library only: `net/http` with Go 1.22+ method and path patterns, `encoding/json`, `log/slog`,
`math`. No web framework, no third-party test libraries.

### Package `calculator`

Pure functions over `float64`. Each returns `(float64, error)`:

| Function | Result | Errors |
|---|---|---|
| `Add(a, b)` | a + b | |
| `Subtract(a, b)` | a − b | |
| `Multiply(a, b)` | a × b | |
| `Divide(a, b)` | a ÷ b | `ErrDivisionByZero` when b = 0 |
| `Power(a, b)` | a ^ b | `ErrDivisionByZero` for 0 to a negative power; `ErrUndefinedResult` for a NaN result (e.g. a negative base with a fractional exponent) |
| `Sqrt(a)` | √a | `ErrNegativeSqrt` when a < 0 |
| `Percentage(a, b)` | a% of b = a × b ÷ 100 | |

Every function returns `ErrOverflow` when the result is ±Inf (e.g. `1e308 × 10`). Errors are exported sentinel
values so callers can match them with `errors.Is`.

### HTTP API

Base path `/api/v1`. One endpoint per operation, all `POST`, JSON in and out.

| Endpoint | Body | Example result |
|---|---|---|
| `POST /api/v1/add` | `{"a": 2, "b": 3}` | `{"result": 5}` |
| `POST /api/v1/subtract` | `{"a": 2, "b": 3}` | `{"result": -1}` |
| `POST /api/v1/multiply` | `{"a": 2, "b": 3}` | `{"result": 6}` |
| `POST /api/v1/divide` | `{"a": 10, "b": 4}` | `{"result": 2.5}` |
| `POST /api/v1/power` | `{"a": 2, "b": 10}` | `{"result": 1024}` |
| `POST /api/v1/percentage` | `{"a": 10, "b": 200}` | `{"result": 20}` (10% of 200) |
| `POST /api/v1/sqrt` | `{"a": 16}` | `{"result": 4}` |
| `GET /healthz` | | `{"status": "ok"}` |

Binary operations require both `a` and `b`. `sqrt` requires `a` and rejects `b`. A missing operand must be told apart
from an operand equal to 0 (decode into `*float64`).

Results are full `float64` values; the API does not round. Rounding is a display concern.

### Errors

Every error response has the same shape:

```json
{"error": {"code": "DIVISION_BY_ZERO", "message": "cannot divide by zero"}}
```

| Status | Code | When |
|---|---|---|
| 400 | `INVALID_JSON` | Body is not valid JSON, is empty, or has a value of the wrong type (`"a": "abc"`) |
| 400 | `UNKNOWN_FIELD` | Body has a field other than `a` / `b` |
| 400 | `MISSING_OPERAND` | `a` (or `b` for a binary operation) is missing or `null` |
| 400 | `UNEXPECTED_OPERAND` | `b` sent to `sqrt` |
| 404 | `NOT_FOUND` | Unknown path under `/api/` (e.g. `/api/v1/modulo`) |
| 405 | (net/http default) | Wrong method, e.g. `GET /api/v1/add` |
| 413 | `BODY_TOO_LARGE` | Body over 1 KB |
| 422 | `DIVISION_BY_ZERO` | Divide by 0, or 0 to a negative power |
| 422 | `NEGATIVE_SQRT` | Square root of a negative number |
| 422 | `OVERFLOW` | Result is ±Inf |
| 422 | `UNDEFINED_RESULT` | Result is NaN |

400 means the request itself is malformed; 422 means the request is well formed but the math has no valid answer.
The mapping from `calculator` errors to codes lives in one place in package `api`.

### Server

- Config from environment: `PORT` (default `8080`), `STATIC_DIR` (optional; when set, the server also serves the built
  frontend from that directory at `/`, with `index.html` as the fallback).
- One structured log line per request (`log/slog`: method, path, status, duration).
- Read/write timeouts set; graceful shutdown on SIGINT/SIGTERM.
- No CORS headers: in development the Vite dev server proxies `/api` to the backend, and in Docker both are served from
  the same origin.

## Frontend (React + TypeScript)

### Stack

Vite, React, TypeScript (strict), Vitest + React Testing Library, plain CSS. No UI framework, no state library.

### Modules

| Module | Responsibility |
|---|---|
| `src/api/client.ts` | One typed function per operation (or a typed `calculate(op, a, b?)` mapped to the endpoint). Returns the result or throws a typed `ApiError` carrying the server's `code` and `message`; network failures become a `NETWORK_ERROR` |
| `src/calculator/` | Keypad state as a pure reducer (`useReducer`): digit entry, operator selection, chaining, clear. No I/O, fully unit tested |
| `src/format.ts` | Display formatting: at most 12 significant digits, trailing zeros trimmed, exponent notation for very large or very small values (`0.1 + 0.2` shows `0.3`) |
| `src/components/` | `Calculator` (wires reducer and API), `Display`, `Keypad` |

### Keypad behavior

Keys: `0`–`9`, `.`, `±`, `+`, `−`, `×`, `÷`, `xʸ`, `%`, `√`, `=`, `AC` (clear all), `⌫` (delete last digit).

- Display shows the pending expression on a small line (`12 ÷`) and the current number on the main line.
- Binary operation: enter `a`, press an operator, enter `b`, press `=` → one API call; the result is shown and becomes
  the next `a`.
- Chaining: pressing an operator when `a`, an operator and `b` are already entered first computes the pending
  operation (API call), then uses the result as `a` for the new operator. `2 + 3 ×` shows `5 ×`.
- Pressing another operator right after an operator replaces it.
- `√` is unary: it applies to the number on the display immediately (API call).
- `%` is binary and reads as "a% of b": `10 % 200 =` → `20`. The expression line shows `10 % of 200`.
- Physical keyboard: digits, `.`, `+ - * /`, `^`, `%`, `Enter`/`=`, `Backspace`, `Escape`.

### Input validation (client side)

- At most 15 digits per number (beyond that `float64` loses precision); further digits are ignored.
- One decimal point per number; no leading zeros (`007` → `7`).
- Operators do nothing until a number has been entered.
- `=` with no pending operation does nothing.
- While a request is in flight, keys are disabled and the display shows a subtle busy state.

The backend still validates everything; client checks are for a better experience, not for safety.

### Errors in the UI

- Server errors appear on the display in plain words (`Cannot divide by zero`, `Invalid input for √`,
  `Number too large`, `Result is undefined`), mapped from the error `code`.
- Network errors show `Can't reach the server`.
- After an error, the next digit starts a new calculation; `AC` always resets.

### Layout and accessibility

- Responsive: on phones the keypad fills the width; on desktop it is centered at a fixed max width (about 360 px).
  Buttons at least 44 × 44 px.
- Every button has an accessible name (`aria-label="divide"`, `"square root"`, …); the display region is
  `aria-live="polite"` so screen readers announce results.

### Configuration

The client calls relative paths (`/api/v1/...`). `vite.config.ts` proxies `/api` to `http://localhost:8080` in
development.

## Tests and coverage

Backend (`go test ./...`):
- `calculator`: table-driven tests for every function, including each error case and boundary values (0, negatives,
  very large and very small numbers).
- `api`: `httptest` tests per endpoint: success, each 400/404/413/422 case, the error JSON shape, `Content-Type`.
- Coverage: `go test -coverprofile=coverage.out ./...` and `go tool cover -html=coverage.out -o coverage.html`.
  Target: 90%+ on `calculator` and `api`.

Frontend (`npm test`):
- Reducer: digit entry rules, operator replacement, chaining, clear, delete, error recovery.
- `format`: rounding, trimming, exponent notation, negative numbers.
- API client: correct path and body per operation, success, `ApiError` from an error response, network failure
  (`fetch` mocked).
- Components: a user clicks `1 2 ÷ 4 =` and sees `3`; a division by zero shows the message (API mocked).
- Coverage: `vitest run --coverage` (`@vitest/coverage-v8`).

`make coverage` produces both reports. The README shows the latest numbers; CI runs both suites on every push.

## Docker

One multi-stage `Dockerfile` at the repo root:

1. `node` (LTS, alpine): `npm ci && npm run build` → static files.
2. `golang` (1.24, alpine): `CGO_ENABLED=0 go build` → one static binary.
3. Runtime `gcr.io/distroless/static-debian12:nonroot`: the binary plus the static files, `STATIC_DIR` set, port 8080,
   runs as non-root.

```sh
docker build -t calculator .
docker run --rm -p 8080:8080 calculator   # open http://localhost:8080
```

Works with Docker Desktop or Colima (`colima start` first). A `.dockerignore` keeps `node_modules`, coverage output and
`.git` out of the build context.

## README contents

1. What it is (two lines) and a screenshot.
2. Quick start with Docker.
3. Running locally: prerequisites (Go 1.24, Node LTS), backend and frontend in two terminals, `make` targets.
4. Tests and coverage: commands and the latest numbers.
5. API reference: endpoints, curl examples for a success, a 400 and a 422.
6. Design decisions and assumptions (the choices in this spec and why).
7. What I'd add with more time.
8. AI usage: how it was built (spec first, milestones, Codex logic review before each commit) and a link to
   `PROMPTS.md`.

## Working agreement

- Conventional Commits, one commit per milestone: scaffold → `calculator` + tests → `api` + tests → server → frontend
  reducer + tests → UI + tests → Docker → CI → README.
- Idiomatic code: `gofmt`/`go vet` clean; ESLint + `tsc --noEmit` clean.
- Nothing is done until its tests pass.
- Logic review before every commit: once tests and linters pass, run `codex review --uncommitted` (Codex reads its
  rubric from `AGENTS.md`). Fix every confirmed finding, add a test for each bug fixed, and review again. At most two
  review rounds per commit: if findings remain after the second, stop and report them instead of looping. Don't change
  correct code to satisfy a false positive; note it and why it was dismissed in the commit body. If Codex is
  unavailable or fails, use the `logic-reviewer` subagent instead.

## Definition of done

- `make test` passes for both layers; coverage meets the targets above.
- `docker build` and `docker run` serve a working calculator at `http://localhost:8080`.
- Every error code in the table can be reproduced with a curl command and shows a clear message in the UI.
- The README steps work on a clean machine.
