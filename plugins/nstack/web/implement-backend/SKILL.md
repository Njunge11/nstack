---
name: implement-backend
description: Use this skill to build the BACKEND of a feature test-first, before any frontend work. The skill drives the feature's checklist to a green backend suite, each test written before its code. tRPC + Drizzle + Vitest/PGlite.
---

# Implement Backend

Build the backend of a feature test-first, from the implementation checklist that the planner wrote. The developer starts the run with the checklist's /goal command, and /goal tracks the work through the checklist: the `## Backend` task list and the `## Done` section, each item ticked when its proof exists.

**The argument `plan` or `push`.** A general skill invokes this skill with one of these arguments to get the stack facts of the repo: the implementation planner and `implement-steps` with `plan`, `open-feature-pr` with `push`. Read `${CLAUDE_SKILL_DIR}/<argument>.md` in full with the Read tool, in one call. Then continue the work of the skill that invoked this one. Do no other part of this skill.

**Checklist:** `$ARGUMENTS` — the path to the implementation checklist (`docs/<project>/checklists/NN-<slug>.md`). If you did not get a path, find it in the tracker (`docs/<project>/tracker.md`).

## Load the standards

Read the checklist first. When it does not exist, stop, report the missing file and load nothing. Then invoke these skills with the Skill tool: `trpc-backend-tests`, `trpc-backend-standards`, `backend-entry-points`, `web-structure`, `open-feature-pr`. Also invoke `state-machines` when the checklist names a machine, a stage, or a file that imports `xstate`, and `eve-agent` when it names an eve tool, a file under `agent/`, or `evals/`. A skill that an earlier run on the same checklist loaded in this session needs no second call.

## Done when

- Every `## Backend` item is ticked.
- Every test file that the branch adds or changes passes, run by name in one `vitest run`. When the diff touches `agent/` or `evals/`, the Gates of `eve-agent` pass. When it touches a file that imports `xstate` or a file under a `machine/` folder, the Gates of `state-machines` for Part A and Part B pass.
- The one review ran, and its faults are fixed ([Review](#review)).
- Every `## Done` item that this run can prove is ticked.
- This checklist's Status in `docs/<project>/tracker.md` is `Done`.
- The work is pushed once ([Push](#push)).

When the checklist also has a `## Frontend + Integration` section, the `implement-frontend` run on the same checklist finishes the slice and pushes it once. This run then ticks the proofs of the Backend items only, sets the Status to `In progress`, and does not push or open a PR.

## How the team builds

- **Branch.** The branch name comes from `open-feature-pr`. Feature work never goes on `main` or an unrelated branch.
- **Test first.** Write a task's test before its code, and see it fail: a test that passes before the code exists does not test the new behavior. A red test is fixed in the code, never in the test: never weaken an assertion, change an expected value to the output, or skip or delete a test. The one exception is a test that contradicts the spec: fix it to say what the spec says.
- **Tests by name.** During the work, run the test file by name (`vitest run <file>`), never the full suite: the push runs the full suite one time.
- **One commit per task.** The git log is the record of the feature, task by task. The message follows the repo's convention and the Language rules of `open-feature-pr`. Never `--no-verify`: a failing hook is part of the work, so fix its cause.
- **The task list is immutable.** Tick items; never add, remove or reword them, because the list is the coverage contract of the checklist. A missing case gets its test under the current task, and a line in the Deviations.
- **Deviations.** Record what you decided alone, each with its reason: a choice the spec left open, a change of scope, an `unsure` review line judged `not a fault`. The record goes in the PR description under the heading `Deviations`, or, in a repo that pushes straight to main, in the body of the last commit before the push; `open-feature-pr` owns its format.

## Review

When every `## Backend` item is ticked, invoke the `review-backend-feature` skill once, with the checklist path and the branch as its arguments. It runs in a forked, read-only agent with no access to this session, which keeps it independent, and returns a verdict.

Fix the verdict in one round, in one commit: `refactor(<feature>): fix review-checklist violations`. Apply the change that each `fail` line names. For each `unsure` line, read the lines it names: when the item rejects the code, fix it as a `fail` line; else record it in the Deviations as `not a fault`, with a reason of one clause. No other line and no remark of the reviewer gets a change. A verdict with no fault needs no commit.

Never a second review of the fix, and never your own walk of the rubric in place of the review: a second review finds new lines in the fix, a fix of those invites a third, and the run never ends (measured: one run made 18 reviews and ran 3 h 15 min after its PR was open). The ticked review item of `## Done` records that the review ran: after a compaction, do not invoke it again.

## Push

Push once, as `open-feature-pr` specifies: it owns the branch, the title, the body and the push, and the push runs the full suite. The push proves the full-suite, PR and Deviations items of `## Done`: tick them in a local commit, which the next push carries; never push for the ticks alone. When the repo pushes straight to main, tick them in the last commit before the push, because no later push carries a tick.

## When a step fails

- **Nobody is at the screen.** Never ask the developer a question in the run, and never hand the developer a command: under a goal nobody answers, and the run waits (measured: 24 min for two questions). When the checklist and the spec leave a choice open, take the spec's plain reading, build it, and record the choice in the Deviations. When a Done item needs a database command (`db:push`, `db:seed`), run it yourself, against the dev database. Only a conflict between the spec and the checklist is a stop, and so is a `fail` line that asks for a change against either: report it and end the run.
- **The `review-backend-feature` invocation fails.** Retry it once. When it fails again, report the failure and stop.
