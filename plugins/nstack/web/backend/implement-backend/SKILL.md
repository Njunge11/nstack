---
name: implement-backend
description: Use to build the backend of a checklist — each test before its code, then one review — to a pushed branch, or to the frontend run of the same checklist. tRPC + Drizzle + Vitest/PGlite.
---

# Implement Backend

Build the backend part of one checklist.

**The argument `plan` or `push`.** The planner and `implement-steps` invoke this skill with `plan`, and `open-feature-pr` with `push`, to get the stack facts. Read `${CLAUDE_SKILL_DIR}/<argument>.md` in full, then return to the skill that invoked this one. Do nothing else.

**Checklist:** `$ARGUMENTS`.

## Load

Invoke with the Skill tool: `trpc-backend-tests`, `trpc-backend-standards`, `backend-entry-points`, `web-structure`, `open-feature-pr`. Also `state-machines` when the checklist names a machine or a file that imports `xstate`, and `eve-agent` when it names an eve tool, a file under `agent/`, or `evals/`.

## Steps

1. **Build.** For each task: write its test, see it fail, write the code, and run the test file by name (`vitest run <file>`). Never run the full suite: the CI run of the pushed commit runs it. When a task needs the schema or the seed on the dev database, run `db:push` and `db:seed` yourself.
   Done when: every `## Backend` task is ticked, the test files that the branch adds or changes pass, and each commit passed the commit hook (lint and typecheck). When the work touches `agent/` or `evals/`, the Gates of `eve-agent` pass; when it touches `xstate` or a `machine/` folder, the Gates of `state-machines` Part A and Part B pass.

2. **Review.** Run `review-backend-feature` one time. Apply the fix of each problem in its report, in one commit. A "not sure" problem gets its fix only when it is real. Do not review the fix.
   Done when: the fix commit exists, or the review found nothing.

3. **Push.** When the checklist also has a `## Frontend + Integration` section, do not push: set the tracker Status to `In progress`, and the frontend run pushes the whole slice. Otherwise tick the `## Done` items, set the tracker Status to `Done`, and push one time, as `open-feature-pr` says.
   Done when: the tracker Status is set, and the push is done or the frontend run has the slice.
