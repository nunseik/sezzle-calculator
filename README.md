# Calculator

A full-stack calculator: a React + TypeScript keypad in the browser, and a small Go REST service that does all the
arithmetic and validation. Built for the Sezzle take-home brief, with correctness and clarity over extra features.

![The calculator showing 12 ÷ 4 = 3](docs/screenshot.png)

## Quick start with Docker

```sh
docker build -t calculator .
docker run --rm -p 8080:8080 calculator   # open http://localhost:8080
```

This works with Docker Desktop or [Colima](https://github.com/abiosoft/colima) (run `colima start` first). One image
serves both the frontend and the API on port 8080.

## Running locally

Prerequisites: Go 1.24 or newer, Node.js LTS (with npm) and `make`.

Run the backend and the frontend in two terminals:

```sh
# Terminal 1: API on http://localhost:8080
cd backend && go run ./cmd/server

# Terminal 2: Vite dev server on http://localhost:5173, proxying /api to :8080
cd frontend && npm ci && npm run dev
```

Or build the frontend once and let the Go server serve it, like the Docker image does: `make run`, then open
http://localhost:8080.

The server reads two environment variables: `PORT` (default `8080`) and `STATIC_DIR` (optional: a directory with the
built frontend to serve at `/`, with `index.html` as the fallback).

| Make target | What it does |
|---|---|
| `make run` | Build the frontend and serve it plus the API at http://localhost:8080 |
| `make run-backend` / `make run-frontend` | The two halves of the two-terminal setup above |
| `make test` | Backend and frontend tests |
| `make lint` | `gofmt`, `go vet`, ESLint and `tsc` |
| `make coverage` | Both coverage reports (below) |
| `make docker-build` / `make docker-run` | The Docker commands from the quick start |

`make run`, `make test-frontend` and `make coverage` need `npm ci` (or `make install`) to have run once in `frontend/`;
`make run` does it for you.

## Tests and coverage

```sh
make test       # go test ./... and vitest run
make coverage   # backend/coverage.html and frontend/coverage/index.html
```

Latest numbers:

| Layer | Package / scope | Statements |
|---|---|---|
| Backend | `internal/calculator` | 100% |
| Backend | `internal/api` | 98.5% |
| Backend | `cmd/server` | 79.4% (mostly `main` itself, which only reads the environment) |
| Frontend | `src/` (107 tests) | 98.5% statements, 96.3% branches, 100% functions, 100% lines |

What is tested:

- **`calculator`**: table-driven tests for every function, each error, and boundaries (0, −0, negatives, overflow,
  underflow, `math.MaxFloat64`, subnormals).
- **`api`**: `httptest` tests for every endpoint's success, every 400/404/405/413/422 case, the error JSON shape and
  `Content-Type`.
- **Server**: static files, the `index.html` fallback, `/api/` paths never falling back to `index.html`, the log line,
  and graceful shutdown.
- **Frontend**: the keypad reducer (digit rules, operator replacement, chaining, √, clear, delete, error recovery),
  `format`, the API client (`fetch` mocked), keyboard mapping, and the `Calculator` component: clicking `1 2 ÷ 4 =`
  shows `3`, a division by zero shows its message, and keys are disabled while a request is in flight and re-enabled
  after it fails.

CI (`.github/workflows/ci.yml`) runs the linters and both test suites with coverage on every push.

## API reference

Base path `/api/v1`. Every operation is a `POST` with a JSON body and returns `{"result": <number>}`. Results are
full `float64` values: the API does not round, so `0.1 + 0.2` returns `0.30000000000000004` and the UI shows `0.3`.

| Endpoint | Body | Result |
|---|---|---|
| `POST /api/v1/add` | `{"a": 2, "b": 3}` | `{"result": 5}` |
| `POST /api/v1/subtract` | `{"a": 2, "b": 3}` | `{"result": -1}` |
| `POST /api/v1/multiply` | `{"a": 2, "b": 3}` | `{"result": 6}` |
| `POST /api/v1/divide` | `{"a": 10, "b": 4}` | `{"result": 2.5}` |
| `POST /api/v1/power` | `{"a": 2, "b": 10}` | `{"result": 1024}` |
| `POST /api/v1/percentage` | `{"a": 10, "b": 200}` | `{"result": 20}` (10% of 200) |
| `POST /api/v1/sqrt` | `{"a": 16}` | `{"result": 4}` |
| `GET /healthz` | | `{"status": "ok"}` |

A success:

```sh
$ curl -s -X POST localhost:8080/api/v1/add -H 'Content-Type: application/json' -d '{"a": 2, "b": 3}'
{"result":5}
```

A 400: the request itself is malformed.

```sh
$ curl -s -X POST localhost:8080/api/v1/add -H 'Content-Type: application/json' -d '{"a": 2}'
{"error":{"code":"MISSING_OPERAND","message":"missing operand \"b\""}}
```

A 422: the request is well formed, but the math has no answer.

```sh
$ curl -s -X POST localhost:8080/api/v1/divide -H 'Content-Type: application/json' -d '{"a": 1, "b": 0}'
{"error":{"code":"DIVISION_BY_ZERO","message":"cannot divide by zero"}}
```

Every error has the same shape, `{"error": {"code": "...", "message": "..."}}`. Each one can be reproduced (the
server does not require the `Content-Type` header, so these leave it out):

| Status | Code | Reproduce with |
|---|---|---|
| 400 | `INVALID_JSON` | `curl -s -X POST localhost:8080/api/v1/add -d '{"a": "abc", "b": 3}'` |
| 400 | `UNKNOWN_FIELD` | `curl -s -X POST localhost:8080/api/v1/add -d '{"a": 2, "b": 3, "c": 4}'` |
| 400 | `MISSING_OPERAND` | `curl -s -X POST localhost:8080/api/v1/add -d '{"a": 2}'` |
| 400 | `UNEXPECTED_OPERAND` | `curl -s -X POST localhost:8080/api/v1/sqrt -d '{"a": 4, "b": 2}'` |
| 404 | `NOT_FOUND` | `curl -s -X POST localhost:8080/api/v1/modulo -d '{"a": 2, "b": 3}'` |
| 405 | (plain text) | `curl -s -i localhost:8080/api/v1/add` |
| 413 | `BODY_TOO_LARGE` | `curl -s -X POST localhost:8080/api/v1/add -d "$(printf '%02000d' 0)"` |
| 422 | `DIVISION_BY_ZERO` | `curl -s -X POST localhost:8080/api/v1/power -d '{"a": 0, "b": -1}'` |
| 422 | `NEGATIVE_SQRT` | `curl -s -X POST localhost:8080/api/v1/sqrt -d '{"a": -4}'` |
| 422 | `OVERFLOW` | `curl -s -X POST localhost:8080/api/v1/multiply -d '{"a": 1e308, "b": 10}'` |
| 422 | `UNDEFINED_RESULT` | `curl -s -X POST localhost:8080/api/v1/power -d '{"a": -8, "b": 0.5}'` |

## Design decisions and assumptions

**Split of responsibilities.** The backend owns all arithmetic and validation; the frontend owns input handling and
display. The browser never computes a result, so the API is the single source of truth and is tested on its own.

**Backend**

- Standard library only: `net/http` with Go 1.22 method patterns, `encoding/json`, `log/slog`. A calculator needs no
  framework, and every line is readable without one.
- `calculator` is pure functions over `float64` with sentinel errors (`errors.Is`); it knows nothing about HTTP. Every
  result goes through one check that turns ±Inf into `ErrOverflow` and NaN into `ErrUndefinedResult`, so neither can
  reach a JSON response.
- `api` maps calculator errors to codes in one table (`internal/api/errors.go`). 400 means the request is malformed;
  422 means it is well formed but the math has no valid answer.
- A missing operand is never read as 0. The body is decoded field by field into `*float64`, so absent and `null` both
  count as missing. Field names must match exactly (`"A"` is an unknown field), and any `b` sent to `sqrt`, even
  `null`, is rejected.
- Bodies are capped at 1 KB: `{"a": …, "b": …}` never needs more.
- `percentage` computes `a × b ÷ 100`, which is exact for everyday inputs (`7% of 300` is `21`, where `0.07 × 300`
  is not). If `a × b` overflows but the percentage itself fits, it divides first.
- Unknown paths under `/api/` return a JSON 404 instead of the frontend's `index.html`. A wrong method on a known
  path still gets net/http's plain 405 with `Allow: POST`.
- The server sends no CORS headers: Vite proxies `/api` in development, and Docker serves everything from one origin.

**Frontend**

- The keypad is a pure reducer (`src/calculator/reducer.ts`). It does no I/O: when a calculation is needed it records
  a `request` in state, the `Calculator` component sends it, and the reply comes back as a `resolved` or `failed`
  action. All keypad rules are therefore unit-tested without React or `fetch`.
- Results keep full precision in state; only the display rounds (12 significant digits). Chaining from `0.1 + 0.2`
  continues with `0.30000000000000004`, not with `0.3`.
- Input is limited to 15 digits per number (a `float64` holds 15–17 significant digits), one decimal point, and no
  leading zeros.
- While a request is in flight every key is disabled. Requests time out after 10 seconds, and any failure (network
  error, timeout, or a response that did not come from the API, such as a proxy error page) shows
  `Can't reach the server` and releases the keypad.

**Keypad behavior the spec left open** (chosen to match common calculators):

- `=` does nothing until `b` is entered: `5 + =` is ignored rather than computing `5 + 5`.
- `√` applies to whatever the display shows, including `a` right after an operator: `9 + √` shows `3`, and `=` then
  gives `12`.
- `±` and `⌫` act on the number being entered. `⌫` does not edit a result or an error; deleting the last digit goes
  back to `0`, which counts as "nothing entered".
- After an error, only a digit, `.` or `AC` do anything; the digit starts a new calculation.
- Error codes the keypad can't trigger still get a message (`Invalid number`, `Operation not available`, …), and any
  unknown code shows `Something went wrong`.

**Tooling.** The current Vite template ships oxlint and TypeScript 7. The project uses ESLint, which the spec names,
and TypeScript 6.0, because `typescript-eslint` does not support TypeScript 7 yet.

## What I'd add with more time

- Browser end-to-end tests (e.g. Playwright) against the Docker image, run in CI. The full flow was checked by hand
  in headless Chrome for this version.
- A Docker build and container smoke test in CI.
- Keyboard shortcuts for `√` and `±`, and a visible highlight on the pending operator key.
- Request IDs in the log line, and `/healthz` used as a container health check.
- Arbitrary-precision decimals (a non-goal here) if exact decimal results matter, such as for money.

## AI usage

Built with Claude Code from a written spec:

1. **Spec first.** [`SPEC.md`](SPEC.md) fixes the API, error table, keypad rules, tests and Docker setup before any
   code. It is the source of truth; the build prompt asks to stop and ask when it is ambiguous.
2. **Milestones.** One Conventional Commit per milestone: scaffold → `calculator` → `api` → server → reducer → UI →
   Docker → CI → README. Each milestone's code, tests and linters had to pass before moving on.
3. **Logic review before every commit.** `codex review --uncommitted` checked each change against the rubric in
   [`AGENTS.md`](AGENTS.md) (correctness, spec drift, tests, robustness), with at most two rounds. It confirmed two
   findings, both fixed with a test and recorded in the commit bodies: `sqrt` accepted `"b": null`, and `√` did nothing
   right after an operator.

The prompts are in [`PROMPTS.md`](PROMPTS.md).
