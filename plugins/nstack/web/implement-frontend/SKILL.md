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

## Order

1. **Build:** write the code for each task, one commit per task.
2. **Design check:** run `pnpm screens`. It compares each screen with its design file (`docs/designs/<Screen>.dc.html`) and prints each difference. Fix them and run it again, for at most 3 rounds. When differences remain after the third round, go on to the next step, and list them in your last message.
3. **E2E tests:** write one browser test for each line under `## E2E tests`, then run `pnpm flows <flow file>`.
4. **Review:** run `review-frontend-feature` one time. Fix its `fail` lines, and the `unsure` lines that are real faults, in one commit. Do not review the fix.
5. **Push:** push one time, as `open-feature-pr` says.

## Done when

- Every task, width and E2E test is ticked, and each design has its design run.
- `pnpm typecheck`, `pnpm lint` and `pnpm flows <flow file>` pass, and `pnpm screens` passes or its differences after 3 rounds are listed.
- The review ran once, and its fix commit exists, or it found nothing.
- The `## Done` items are ticked, the tracker Status is `Done`, and the branch is pushed once.

## Team rules

- **No component tests.** No jsdom or React Testing Library tests, and no mocked network. Screens are tested only by the Playwright flows in `packages/e2e`.
- **The task list does not change.** Tick items; never add, remove or reword them.
- **Backend gap.** A value that no procedure returns goes into the checklist's `## Backend`. Build it with `implement-backend` in this session, then wire it.
- **A recipe wins** over a checklist item that its Don't list forbids.
- **Fix the code, not the test.**
- **Never `--no-verify` or `LEFTHOOK=0`.**
- **Never ask questions.** When the spec leaves a choice open, take its plain reading. Run `db:push` and `db:seed` yourself. Stop only when the spec and the checklist contradict each other.
- **Last message:** list each choice you made alone, one line each. Write nothing when there is none.

## When something fails

- **The review fails to start.** Try once more. If it fails again, stop and report it.
