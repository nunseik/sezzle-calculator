# Prompts

The prompts used to build this project with Claude Code, verbatim.

## 1. Planning: spec and review rubric

[`SPEC.md`](SPEC.md) and [`AGENTS.md`](AGENTS.md) were written before any code and committed first. They came from a
planning session with Claude: I asked it to break the assignment down, made the design decisions, and Claude turned
them into the spec and the review rubric. These are my messages from that session, in order, typos included. Claude's
replies are not included.

1. > I got this from Sezzle:
   >
   > [the assignment brief, pasted as received]

2. > The email is from yesterday: Dec 10, 2026, 12:25 PM

3. > Not yet. I want to think this through first so the prompts there will be clean and professional. First, I want to
   > udnerstand the assignment fully and what parts/modeules witll be needed for this minimal calculator, the container
   > they asked, and stuff like that.

4. > API shape: One per operation such as POST /api/v1/divide
   >
   > 2. UI Style: Classic keypad
   > 3. Unary operations take one number only with a clear error if anything else is sent.
   > 4. usually percentage is a% of b in most calcs
   > 5. Use float64 and round for display only
   > 6. 400 for malformed req and 422 for math error
   > 7. Approved that selection, let's stick to the most standard for this application and basic for what they asked
   >    here (TypeScript preferred)
   > 8. Docker (we use colima locally)
   >
   > Let's draw the initial spec and save to the new folder where I'll start the prompts. We can have the prompts (the
   > reference prompts here). I was even considering running it fully automated from start to finish to show my
   > autonomous dev flow using a single prompt with a well determined spec and usng goals and subagents if needed. Maybe
   > we keep things simple for this task but could be an interesting approach, not sure what they are going for here.

5. > I'm considering adding an additional logic-review before any commit (per usual in my other projects) so it runs
   > codex review and make fine adjustments autonomously if it catches any logic error or drifting (without wasting too
   > many tokens since it runs on Codex)

6. > should I mention we're using Colima so it runs more easily? I'm quite sure colima is the only Docker locally

Message 4 answers eight design questions Claude had asked (API shape, UI style, unary operations, percentage,
number type, status codes, stack, Docker). Message 5 led to `AGENTS.md` and the review step in SPEC.md's working
agreement. Message 6 led to the Colima line in the build prompt.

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
