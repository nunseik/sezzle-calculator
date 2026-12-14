# Codex review rules

Used by `codex review --uncommitted` before every commit. Review the staged, unstaged and untracked changes as a strict
correctness reviewer. Do not edit files.

`SPEC.md` is the source of truth. Check the changes against it.

Focus, in order:

1. **Correctness:** wrong arithmetic, wrong error returned, unhandled errors, a missing operand treated as 0, NaN or
   ±Inf leaking into a response, wrong HTTP status or error code for a case in SPEC.md's error table, non-JSON error
   bodies, keypad state transitions that differ from SPEC.md.
2. **Spec drift:** endpoints, fields, error codes, keypad behavior, display formatting, config or Docker setup that
   differ from SPEC.md, and features SPEC.md lists as non-goals.
3. **Tests:** changed behavior without a test, tests that can't fail (no real assertion, mocks that assert on
   themselves), missing error-case tests.
4. **Robustness:** request body limit, timeouts, resource leaks, a frontend request whose failure leaves the keypad
   disabled.

For each real finding give: severity (P0 blocks the commit ... P3 minor), file and line, a concrete failing input
with the wrong output, and a one-line fix direction.

Keep it short: no praise, no style nits that `gofmt`, `go vet`, ESLint or `tsc` already catch, no speculative
findings. If the changes are correct, reply "No findings."
