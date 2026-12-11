---
name: implement-steps
description: Use this skill to execute a STEP implementation checklist — work that only changes the code's structure, not what the software does. The skill drives the checklist's steps to green standing checks at baseline counts and an open PR, or a push to main. Backend and frontend step checklists both run here; the checklist's Domain picks the rules.
---

# Implement Steps

Execute a step implementation checklist: work that changes the structure of the code and not what the software does. The developer starts the run with the checklist's `/goal` command, and `/goal` tracks the work through the checklist's `## Steps` and `## Done` sections.

**Checklist:** `$ARGUMENTS` — the path to the implementation checklist (`docs/<project>/checklists/NN-<slug>.md`). If you did not get a path, find it in the tracker (`docs/<project>/tracker.md`).

## What to load

The checklist's `## Scope` names the Domain: `backend` or `frontend`. A checklist with no Domain line is backend. `CLAUDE.md` at the repo root has a line that starts with `Build skills:`, which names the backend build skill, then the frontend build skill. Invoke the build skill of the Domain with the argument `plan`, and read the part "A step checklist" of its plan file: it names the rules skills, the review skill, the standing checks and the branch rule of the run. This skill names no stack and no skill of a stack.

Then invoke `open-feature-pr` and each rules skill that the plan file names, because a skill is loaded only when it is invoked. The rules skills govern every edit; `open-feature-pr` owns the commit messages, the push and the PR body.

## The run

The order matters:

1. Follow the branch rule of the plan file. Then record the baseline before the first change: run the standing checks, and keep each command, its summary counts and its exit status. The `## Done` items compare against those counts.
2. Execute the `## Steps` in order, each exactly as written and nothing more. The step list is immutable: never add, remove or reword a step. Make one commit for each step that changes files. Never use `--no-verify`: a failing hook is part of the work.
3. Invoke the review skill that the plan file names, one time, on the finished work. It runs in a forked, read-only agent, so the review stays independent of this session. Then make one fix round, in one commit, `refactor(<slug>): fix review-checklist violations`:
   - Fix each `fail` line.
   - For each `unsure` line, read the lines it names. Fix it when the item rejects the code; else record it as `not a fault`, with a reason of one clause.
   - A `pass` or `skipped` line, and a remark beside the lines, change nothing.

   Never review the fix a second time, and never walk the rules yourself in place of the review: each review of a fix finds new lines (measured: one run made 18 reviews and ran 3 h 15 min after its PR was open). A verdict with nothing to fix needs no commit.
4. Tick the `## Done` items, set the checklist's Status in `docs/<project>/tracker.md` to `Done`, and commit both. Then push once, as `open-feature-pr` specifies. With a PR, tick the PR item with its URL in a local commit that the next push carries, and never push for that tick alone. In a repo that pushes straight to main, tick it in the last commit before the push, because no later push carries a tick.

## Done when

- Each step is executed, in order, and ticked.
- The standing checks are green at the baseline counts.
- The review ran once, and its fix commit holds each fault it found.
- Each `## Done` item is ticked when its proof exists.
- The tracker Status of the checklist is `Done`.
- The work is pushed once.

Record each choice you made alone (the plain reading of a step that left a choice open, a `## Done` item you had to reword, an `unsure` line you judged `not a fault`) under the heading `Deviations` in the PR description, or, in a repo that pushes straight to main, in the body of the last commit before the push; `open-feature-pr` owns that format.

## When a step fails

- **`CLAUDE.md` has no `Build skills:` line.** Stop and report it: the line names the build skills of the repo, and this skill does not guess them.
- **A baseline check is red on the fresh branch.** The failure is `main`'s, not this run's. Stop and report the red check with its output.
- **A standing check goes red after an edit.** The edit changed behavior. Fix the code until the check is green at the baseline counts. Never edit a test to get to green, because a step checklist changes structure only. The one exception is a test that names a moved path or import: update that reference, and keep the assertions.
- **A step conflicts with a rules skill, or a review `fail` line contradicts a step or a rules skill.** Stop and report the step or the line, and the conflict. Never execute or reword the step.
- **The review invocation fails.** Retry it once. When it fails again, stop and report the failure.
- **Nobody is at the screen.** Never ask the developer a question in the run, and never hand the developer a command: under a goal nobody answers, and the run waits (measured: 24 min for two questions). When a step leaves a choice open, take its plain reading and record it under `Deviations`. When a `## Done` item needs a command that touches the dev database or needs a key, run it yourself.
