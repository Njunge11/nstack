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

1. **Build.** For each task: write its test, see it fail, write the code, and run the test file by name (`vitest run <file>`). One commit per task.
   Done when: every `## Backend` task is ticked, the test files that the branch adds or changes pass, and `pnpm typecheck` and `pnpm lint` pass. When the work touches `agent/` or `evals/`, the Gates of `eve-agent` pass; when it touches `xstate` or a `machine/` folder, the Gates of `state-machines` Part A and Part B pass.

2. **Review.** Run `review-backend-feature` one time. Apply the fix of each problem in its report, in one commit. A "not sure" problem gets its fix only when it is real. Do not review the fix.
   Done when: the fix commit exists, or the review found nothing.

3. **Push.** When the checklist also has a `## Frontend + Integration` section, do not push: set the tracker Status to `In progress`, and the frontend run pushes the whole slice. Otherwise tick the `## Done` items, set the tracker Status to `Done`, and push one time, as `open-feature-pr` says.

## Team rules

- **Test first.** Each task's test is written before its code, and fails first.
- **Fix the code, not the test.** The one exception is a test that contradicts the spec.
- **Never run the full suite** during the work. The push runs it.
- **The task list does not change.** Tick items; never add, remove or reword them.
- **Never `--no-verify`.**
- **The spec wins.** When the checklist contradicts the spec, build what the spec says, and list it in your last message.
- **Never ask questions.** When the spec leaves a choice open, take its plain reading.
- **When you are stuck on how to build something,** look only in: this repo's code, the library's official docs, its source code, and its issue tracker. Never use a blog or a forum.
- **Run `db:push` and `db:seed` yourself.**
- **Last message:** list each choice you made alone, one line each. Write nothing when there is none.

## When something fails

- **When something fails 3 times, stop and report it.** For example: the review does not start, or a tool crashes.
