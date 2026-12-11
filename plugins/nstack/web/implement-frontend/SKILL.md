---
name: implement-frontend
description: Use this skill to build the FRONTEND of a feature — pages, components, queries, mutations — or to rework an existing surface (a prototype, a rule-violating page). The skill builds each screen from its design source file until the design check passes (the built screen looks like the design to a person), then writes and runs the end-to-end tests of the checklist, to a green pnpm flows run and an open PR. Next.js + tRPC + TanStack Query + shadcn + Playwright.
---

# Implement Frontend

Build the frontend of one checklist: each `F` behavior wired to the real backend, each screen like its design, the slice proved by its end-to-end tests. The run starts from the checklist's `/goal` command.

**The argument `plan`.** The planner and `implement-steps` invoke this skill with `plan` to get the stack facts. Read `${CLAUDE_SKILL_DIR}/plan.md` in full, then return to the skill that invoked this one. Do nothing else.

**Checklist:** `$ARGUMENTS`. With no path, take it from `docs/<project>/tracker.md`. To rework a surface that exists, see [Existing UI](#existing-ui).

## Load

Invoke with the Skill tool: `e2e-tests`, `frontend-standards`, `web-structure`, `open-feature-pr`, and the recipe skill of each `frontend-standards` catalog row that the checklist matches. Also `frontend-wiring` when the work changes the tRPC wiring, `frontend-authoring-custom` for a custom compound component, `eve-agent` for a client that imports `eve/react`, and `state-machines` when a screen shows a machine's stage.

## Order

Each step needs the one before it.

1. **Build** each `F` item, one commit each, on the branch of the backend run (or the branch `open-feature-pr` names when the checklist has no `## Backend`).
2. **Design check.** Read each design's source file before you build its screen. Run `pnpm screens` and fix each difference it prints. `e2e-tests` → "The design check" owns the rules.
3. **E2E tests.** Write one test per `E` line, then run `pnpm flows <flow file>`. A failing test is a fault in the app: fix the app.
4. **Review** once with `review-frontend-feature`, then one fix commit.
5. **Push** once, as `open-feature-pr` says. This push carries the backend run's commits too.

## Done when

- Every `F`, `V` and `E` item is ticked, and each `D` item has its design run.
- `pnpm typecheck`, `pnpm lint`, `pnpm screens` and `pnpm flows <flow file>` pass.
- The review ran once, and its fix commit exists, or it found nothing.
- The `## Done` items are ticked, the tracker Status is `Done`, and the branch is pushed once.

## Team rules

- **No component tests.** No jsdom test and no mocked network. The E2E tests are the only proof of a screen.
- **The task list does not change.** Tick items; never add, remove or reword them.
- **Never fake backend data.** A value that no procedure returns is a backend gap: add it to the checklist's `## Backend`, build it with `implement-backend` in this session, then wire it.
- **A recipe wins** over a checklist item that its Don't list forbids.
- **Never weaken a test** to make it pass, and never skip or delete one.
- **Never `--no-verify` or `LEFTHOOK=0`.** A failing hook is part of the work.
- **One review.** Fix each `fail` line, and each `unsure` line that is a real fault. Never review the fix again: one run made 18 reviews in a loop.
- **No questions.** Nobody watches the run. When the spec leaves a choice open, take its plain reading. Run database commands (`db:push`, `db:seed`) yourself. Stop only when the spec and the checklist contradict each other.
- **Last message:** list each choice you made alone, one line each. Write nothing when there is none.

## Existing UI

To rework a surface that breaks the rules: list each violation of `frontend-standards` and the matching recipes with `file:line`, write an E2E flow for it first when it has none, then put the violations in a step checklist with `Domain: frontend` and run `implement-steps`.

## When something fails

- **The review fails to start.** Try once more. If it fails again, stop and report it.
