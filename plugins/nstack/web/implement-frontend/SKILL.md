---
name: implement-frontend
description: Use to build the frontend of a checklist — each screen from its design, then the end-to-end tests, to a pushed branch. Next.js + tRPC + TanStack Query + shadcn + Playwright.
---

# Implement Frontend

Build the frontend part of one checklist.

**The argument `plan`.** The planner and `implement-steps` invoke this skill with `plan` to get the stack facts. Read `${CLAUDE_SKILL_DIR}/plan.md` in full, then return to the skill that invoked this one. Do nothing else.

**Checklist:** `$ARGUMENTS`.

## Load

Invoke with the Skill tool: `e2e-tests`, `frontend-standards`, `web-structure`, `open-feature-pr`, and the recipe skill of each `frontend-standards` catalog row that the checklist matches. Also `frontend-wiring` when the work changes the tRPC wiring, `frontend-authoring-custom` for a custom compound component, `eve-agent` for a client that imports `eve/react`, and `state-machines` when a screen shows a machine's stage.

## Steps

1. **Build.** Write the code for each task, one commit per task.
   Done when: every task is ticked, and `pnpm typecheck` and `pnpm lint` pass.

2. **Design check.** Run `pnpm screens`. It compares each screen with its design file (`docs/designs/<Screen>.dc.html`) and prints each difference. Fix them and run it again, for at most 3 rounds.
   Done when: no difference is left, or you list the ones left in your last message.

3. **E2E tests.** Write one browser test for each line under `## E2E tests`, then run `pnpm flows <flow file>`.
   Done when: every E2E line is ticked, and the flows pass.

4. **Review.** Run `review-frontend-feature` one time. Fix its `fail` lines, and the `unsure` lines that are real faults, in one commit. Do not review the fix.
   Done when: the fix commit exists, or the review found nothing.

5. **Push.** Tick the `## Done` items, set the tracker Status to `Done`, and push one time, as `open-feature-pr` says.

## Team rules

- **No component tests.** No jsdom or React Testing Library tests, and no mocked network.
- **The task list does not change.** Tick items; never add, remove or reword them.
- **Backend gap.** A value that no procedure returns goes into the checklist's `## Backend`. Build it with `implement-backend` in this session, then wire it.
- **A recipe wins** over a checklist item that its Don't list forbids.
- **Fix the code, not the test.**
- **Never `--no-verify` or `LEFTHOOK=0`.**
- **The spec wins.** When the checklist contradicts the spec, build what the spec says, and list it in your last message.
- **Never ask questions.** When the spec leaves a choice open, take its plain reading.
- **When you are stuck on how to build something,** look only in: this repo's code, the library's official docs, its source code, and its issue tracker. Never use a blog or a forum.
- **Last message:** list each choice you made alone, one line each. Write nothing when there is none.

## When something fails

- **When something fails 3 times, stop and report it.** For example: the review does not start, or a tool crashes.
