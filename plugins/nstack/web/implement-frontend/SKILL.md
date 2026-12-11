---
name: implement-frontend
description: Use this skill to build the FRONTEND of a feature — pages, components, queries, mutations — or to rework an existing surface (a prototype, a rule-violating page). The skill builds each screen from its design source file until the design check passes (the built screen looks like the design to a person), then writes and runs the end-to-end tests of the checklist, to a green pnpm flows run and an open PR. Next.js + tRPC + TanStack Query + shadcn + Playwright.
---

# Implement Frontend

Build the frontend of one feature slice from its checklist: each behavior wired to the real backend, each screen looking like its design, the slice proved by its end-to-end tests. The run starts from the checklist's `/goal` command, which tracks the work through the checklist's ticks. When the checklist has a `## Backend` section, `implement-backend` ran on it first in this session: build on its branch. Otherwise `open-feature-pr` names the branch.

**The argument `plan`.** The implementation planner and `implement-steps` invoke this skill with the argument `plan` to get the stack facts of the repo. Read `${CLAUDE_SKILL_DIR}/plan.md` in full with the Read tool, in one call. Then continue the work of the skill that invoked this one. Do no other part of this skill.

**Checklist:** `$ARGUMENTS` — the path to the implementation checklist (`docs/<project>/checklists/NN-<slug>.md` or `features/<name>/checklist.md`). If you did not get a path, find it in the tracker (`docs/<project>/tracker.md`). Reworking a surface that already exists and violates the rules? Use [Existing UI](#existing-ui) instead.

## Load the standards

Read the checklist first. When it does not exist, stop, report the missing file, and load nothing. Then, before you build, invoke these skills with the Skill tool, one call each: a skill's rules reach the work only when it is loaded.

- `e2e-tests`, `frontend-standards`, `web-structure` and `open-feature-pr`, always.
- `frontend-wiring`, when the work changes the tRPC client or server wiring.
- `frontend-authoring-custom`, when it adds a custom compound component.
- `eve-agent`, when it touches a client that imports `eve/react`.
- `state-machines`, when it touches a file that imports `xstate` or `@xstate/react`, or shows a machine's stage.
- The recipe skill of each row of the `frontend-standards` catalog that applies. Walk the catalog row by row against every `F<n>` and `V<n>` item: a recipe that the checklist names does not end the walk.

A skill that an earlier run on the same checklist loaded in this session stays loaded.

## Done when

- Every `F<n>`, `V<n>` and `E<n>` item is ticked when its proof exists (a `V<n>` item with the path of its screenshot), and every `D<n>` item has the proof of `e2e-tests` → "The proof".
- `pnpm typecheck` and `pnpm lint` pass in the app and in the e2e package. When the diff touches a client that imports `eve/react`, the Gates of `eve-agent` pass; when it touches a file that imports `xstate` or `@xstate/react`, the Gates of `state-machines` Part A and Part C pass.
- `pnpm screens` passes for the routes of the checklist, and `pnpm flows <flow file>` passes.
- The review ran once, and one commit fixes its `fail` lines, or it returned none.
- Every provable `## Done` item is ticked, the checklist's Status in `docs/<project>/tracker.md` is `Done`, the [Deviations](#deviations) are recorded, and the branch is pushed once.

## The order of the work

The order matters: the design check needs the built screen, a test needs the real screens, roles and labels, and the review needs the finished diff.

1. **Build each `F<n>` item.** The `## Frontend + Integration` section is the task list. It is immutable: tick items, never add, remove or reword them. Build each task to the recipes that apply and to the design of its screen, and no more than the task; refactor only as far as this feature needs, and duplication alone is no reason to extract. `web-structure` places every file, never an imitation of existing code. Keep the spec's copy word for word, and never invent an undecided screen, state or label: record the open question in the Deviations. Wire the real tRPC procedures of the feature's router (`features/<name>/api`), never an invented shape; a value that no procedure returns is a [backend gap](#backend-gaps). When an item asks for what the Don't list of an applying recipe forbids, the recipe wins: build to the recipe, and record it in the Deviations. A case the list lacks gets an end-to-end test in step 3 and a line in the Deviations.
2. **Make each screen look like its design.** Read the design's source file (`docs/designs/<Screen>.dc.html`) whole before you build its screen: it holds each value. A design that the checklist names and the repo does not hold is a stop: report it, and never build a screen from a design you did not read. (An older checklist names its designs in `## Design facts`, one per group.) Check each `D<n>` line that names a route in one `pnpm screens` run; a `D<n>` line that names an `E<n>` step is checked by `expectDesign` in that step. Fix each difference that the run prints, in the screen, the shared part or the theme file, until the run passes. For each `V<n>` item, save a screenshot at its width and check it against the responsive rules of `frontend-standards`. `e2e-tests` → "The design check" owns the rest: never a raw or arbitrary value, a size token in the theme, an exception in the check or a change to a design file, and the reviewer is the one judge of the five things the run does not compare.
3. **Write the end-to-end tests, then run them.** There is no component-test layer, so no jsdom test and no mocked network: the tests of the `## E2E tests` list prove the screens. They are written now, from the list, because a test needs the real screens; each expected value comes from the spec, never from what the screen shows. Write one test, or one `test.step` of a journey, per `E<n>` line, in the flow file that the checklist names, and commit the flow file once. A test that fails is a fault in the app: follow `e2e-tests` → "A test that fails". Never skip, weaken or delete a test, never change an expected value to what the app shows, and never start a dev server to look.
4. **Review once, fix once.** Invoke `review-frontend-feature` with the checklist path and the branch: a forked, read-only agent with no access to this session, so its verdict is independent. Fix in one commit (`refactor(<feature>): fix review-checklist violations`) each `fail` line, and each `unsure` line whose item rejects the code when you read the lines it names; record each other `unsure` line in the Deviations as `not a fault`, with a reason of one clause. A `pass`, `skipped` or `developer-check` line, and a remark beside the lines, change nothing. A line in the verdict's `backend` block is a backend gap. After the fix, run `pnpm screens` again for each design it touched, and `pnpm flows <flow file>` when it changed a screen or a test. Never review the fix a second time, and never walk the rubric yourself in place of the review: each review of a fix finds new lines in it (measured: one run made 18 reviews and ran 3 h 15 min after its PR was open). Tick the review item of `## Done` with the fix commit: after a compaction, the tick shows that the review ran.
5. **Push once, as `open-feature-pr` specifies.** It is the one push of the slice and carries the backend run's commits too; its pre-push hook runs the full end-to-end suite. Before it, tick the provable `## Done` items and set the tracker Status. In a repo that pushes straight to main, tick the PR item, the full-suite item and the Deviations item in the last commit before the push, because no later push carries them; otherwise tick them after the push in a local commit, and never push for a tick alone. The last message reports the `E<n>` lines as `e2e-tests` → "The report" states.

## Commits

One commit per task, its message under the Language rules of `open-feature-pr`. Never `--no-verify` or `LEFTHOOK=0`: a failing hook is part of the work.

## Deviations

Record what you decided alone: a choice that the spec left open, an undecided screen, state or label, a change of scope, a backend gap you filled, a recipe that overrode a checklist item, a commit that holds two tasks, and an `unsure` review line you judged `not a fault`. The record goes in the PR description under the heading `Deviations`, or, in a repo that pushes straight to main, in the body of the last commit before the push; `open-feature-pr` owns its format.

## Backend gaps

A backend gap is a value the UI needs that no procedure returns, or a backend or contract bug found while integrating. Never derive, hardcode or fake the value in the client: the screen would pass with no backend behind it. Write the missing behavior into the checklist's `## Backend` section, one observable behavior per line, and keep building the parts it does not touch (a part takes its values as props). Invoke `implement-backend` on the same checklist in this session; it builds the new items and does not push. Then wire the real procedure, and record the gap in the Deviations.

## Existing UI

When a surface exists but violates the rules, never imitate it (existing code is no precedent, per `web-structure`) and never rebuild it blind. Load the standards, walk the `## Rules` of `frontend-standards` and the Verify list of each matching recipe over the surface, and record each violation with `file:line`. When the surface has no end-to-end flow, write one first to `e2e-tests` and see it pass: it guards the rework. Write the violations as a step checklist with `Domain: frontend` in its `## Scope`, and invoke `implement-steps` on it.

## When a step fails

- **The repo has no e2e package** (`packages/e2e/playwright.config.ts`, or `e2e/playwright.config.ts` in a repo with one app). Stop and tell the developer to run `/nstack:web-scaffold-repo`, which adds it: never build a screen with no way to prove it.
- **The checklist has no `## Frontend + Integration` section.** Write it first, in the frontend format of the `implementation-planner` skill, with the error and empty states of the spec.
- **The checklist has a `## Frontend + Integration` section and no `## E2E tests` section.** An older planner wrote it. Before you build, write the section from the spec as `e2e-tests` → "The list first" states, with the Done item `Every E item is checked`, commit it (`docs(<feature>): the e2e list`), and record it in the Deviations.
- **`pnpm flows` or `pnpm screens` says a server already answers on its port.** Another run holds the port: wait for it to end and run again. Never stop a server you did not start, and never change the port.
- **Nobody is at the screen.** Never ask the developer a question in the run, and never hand the developer a command: under a goal nobody answers, and the run waits (measured: 24 min for two questions). When the checklist and the spec leave a choice open, build the spec's plain reading and record the choice in the Deviations. When a Done item needs a database command (`db:push`, `db:seed`), run it yourself against the dev database. Only a conflict between the spec and the checklist is a stop: report it and end the run.
- **A review `fail` line contradicts the spec or the checklist.** Stop and report the line and the conflict.
- **The review invocation fails.** Retry it once. If it fails again, report the failure and stop. Never substitute your own walk of the review checklists: that breaks the review's independence.
