# Prompts

The prompts used to build this project with Claude Code, verbatim.

## 1. Spec and review rubric

[`SPEC.md`](SPEC.md) and [`AGENTS.md`](AGENTS.md) were written before any code and committed first. They are the
input to the build prompt below.

## 2. Build

> Build the project described in SPEC.md, in this repository. The spec is the source of truth: if something in it is
> ambiguous or seems wrong, stop and ask me rather than guessing.
>
> Work in the milestones listed under "Working agreement", in order. For each milestone: write the code and its tests,
> run the tests and linters, then run the logic review described in SPEC.md (`codex review --uncommitted`, rubric in
> AGENTS.md) and fix what it confirms, at most two rounds. Commit only when tests, linters and the review are clean,
> with a Conventional Commit message. Don't move on with a failing test or an open P0/P1 finding.
>
> Keep it small and idiomatic: Go standard library only, Vite + React + TypeScript + Vitest on the frontend, no extra
> dependencies unless the spec names them. Prefer clear code over clever code; a reviewer should be able to read any
> file in a few minutes.
>
> Docker on this machine runs through Colima: if `docker info` fails, run `colima start` first. Keep the Dockerfile and
> README runtime-neutral so they work with Docker Desktop too.
>
> When all milestones are done, check every item under "Definition of done" yourself (run the tests, the coverage, the
> Docker build and container, and the curl examples from the README) and report what passed, what didn't, and anything
> you decided that the spec didn't cover.

## 3. Logic review

Before each commit, Claude Code ran `codex review --uncommitted`. Codex reads its rubric from
[`AGENTS.md`](AGENTS.md); there is no separate prompt.
