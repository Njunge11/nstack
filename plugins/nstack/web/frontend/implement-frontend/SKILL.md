---
name: implement-frontend
description: Use to build the frontend of a checklist — each screen from its design, then the end-to-end tests, to a pushed branch. Next.js + tRPC + TanStack Query + shadcn + Playwright.
---

# Implement Frontend

Build the frontend part of one checklist.

**The argument `plan`.** The planner and `implement-steps` invoke this skill with `plan` to get the stack facts. Read `${CLAUDE_SKILL_DIR}/plan.md` in full, then return to the skill that invoked this one. Do nothing else.

**Checklist:** `$ARGUMENTS`.

## Load

Invoke with the Skill tool: `e2e-tests`, `frontend-standards`, `web-structure`, `open-feature-pr`, and each skill of the `frontend-standards` catalog that the checklist matches.

## Steps

1. **Build.** Write the code for each task, one commit per task.
   Done when: every task is ticked, and `pnpm typecheck` and `pnpm lint` pass.

2. **Design check.** Run `pnpm screens`. It compares each screen with its design file (`docs/designs/<Screen>.dc.html`) and prints each difference. Fix them and run it again, for at most 3 rounds.
   Done when: no difference is left, or you list the ones left in your last message.

3. **E2E tests.** Write one browser test for each line under `## E2E tests`, then run `pnpm flows <flow file>`.
   Done when: every E2E line is ticked, and the flows pass.

4. **Review.** Run `review-frontend-feature` one time. Apply the fix of each problem in its report, in one commit. A "not sure" problem gets its fix only when it is real. Do not review the fix.
   Done when: the fix commit exists, or the review found nothing.

5. **Push.** Tick the `## Done` items, set the tracker Status to `Done`, and push one time, as `open-feature-pr` says.

## Team rules

- **Backend gap.** A value that no procedure returns goes into the checklist's `## Backend`. Build it with `implement-backend` in this session, then wire it.
- **A recipe wins** over a checklist item that one of its rules forbids.
