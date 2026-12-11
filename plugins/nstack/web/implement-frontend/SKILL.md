---
name: implement-frontend
description: Use to build the frontend of a checklist — each screen from its design, then the end-to-end tests, to a pushed branch. Next.js + tRPC + TanStack Query + shadcn + Playwright.
---

# Implement Frontend

Build the frontend part of one checklist.

**The argument `plan`.** The planner and `implement-steps` invoke this skill with `plan` to get the stack facts. Read `${CLAUDE_SKILL_DIR}/plan.md` in full, then return to the skill that invoked this one. Do nothing else.

**Checklist:** `$ARGUMENTS`. With no path, take it from `docs/<project>/tracker.md`.

## Load

Invoke with the Skill tool: `e2e-tests`, `frontend-standards`, `web-structure`, `open-feature-pr`, and the recipe skill of each `frontend-standards` catalog row that the checklist matches. Also `frontend-wiring` when the work changes the tRPC wiring, `frontend-authoring-custom` for a custom compound component, `eve-agent` for a client that imports `eve/react`, and `state-machines` when a screen shows a machine's stage.

## Order

1. **Build** each task, one commit each, on the branch of the backend run (or the branch `open-feature-pr` names when the checklist has no `## Backend`).
2. **Design check.** The design of a screen is `docs/designs/<Screen>.dc.html`. Run `pnpm screens` and fix each difference it prints, as `e2e-tests` → "The design check" says.
3. **E2E tests.** Write one test per line of `## E2E tests`, then run `pnpm flows <flow file>`.
4. **Review** once with `review-frontend-feature`. Fix its `fail` lines and the `unsure` lines that are real faults, in one commit. Never review the fix.
5. **Push** once, as `open-feature-pr` says.

## Done when

- Every task, width and E2E test is ticked, and each design has its design run.
- `pnpm typecheck`, `pnpm lint`, `pnpm screens` and `pnpm flows <flow file>` pass.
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
