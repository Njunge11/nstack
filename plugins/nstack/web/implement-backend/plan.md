# The plan file of implement-backend

For the implementation planner. It has the baseline of the repo, the test skill of the `## Backend` section, the format of that section, the facts of a step checklist with `Domain: backend`, and the checks of step 5 for that section.

## The baseline of the repo

Check that these exist: `CLAUDE.md`, `.github/workflows/ci.yml`, `lefthook.yml`, `.lefthook/pre-push/e2e.sh`, `.env.example` and the e2e package (`packages/e2e/playwright.config.ts`, or `e2e/playwright.config.ts` in a repo with one app) exist, and `CLAUDE.md` says whether work goes straight to main. When one is missing, stop and tell the developer to run `/nstack:web-scaffold-repo` on the repo first: a checklist built on a repo with no CI check, no hooks, no e2e package or no git-flow rule fails at its Done items, not at build time.

## The test skill

Invoke `trpc-backend-tests` with the Skill tool before you write the first `## Backend` section. Its Review checklist defines the tests the builder writes: write every task so its tests can pass that checklist.

## A step checklist with `Domain: backend`

- The rules skills: `web-structure`, `trpc-backend-standards` and `backend-entry-points`. Also `state-machines`, when the steps touch a file that imports `xstate` or a file under a `machine/` folder.
- The walk: the Review checklist of `trpc-backend-standards`. When the diff touches a file that imports `xstate` or a file under a `machine/` folder, also the Shared items and the domain's items of the `state-machines` Review checklist, with its Gates. Then the tree and the Placement rules of `web-structure` over every file that the diff adds or moves: move a misplaced file now.
- The review skill: `review-backend-feature`, with the checklist path and the branch as its arguments. A diff with no test changes passes the test-skill items trivially; that is expected.
- The standing checks: the `test`/`test:run` and `typecheck` scripts of the affected packages.
- The branch rule: create the branch that `## Scope` names (`<type>/<slug>`) off an up-to-date `main`. If the session is already on that branch, continue on it. Never commit to `main` or an unrelated branch.

## The format of the `## Backend` section

How to write a TDD implementation checklist for backend work that changes what the software does. The builder (implement-backend) implements it with TDD, one task at a time.

#### How to fill it

- Copy the spec's wording verbatim. Do not invent labels or microcopy.
- Write each task so its tests can pass the Review checklist of the `trpc-backend-tests` skill (invoked in Step 4): one observable behavior, expected values from the spec, testable in its layer's test setup.
- Each failure path the spec states is a behavior: give it its own task. The task list is the feature's coverage contract — a behavior with no task gets no test.
- A task is a behavior, never a test file. The builder writes a task's tests inside that task (its Red step), so a task that only names a test file (`<file>.test.ts covers …`) has no work of its own, gets no commit of its own, and fails the Done item "one commit per task". Write the cases a behavior's test needs into the task that builds the behavior. A fake's contract-test case goes in the task that adds the fake's method.
- A behavior an entry point exposes gets its tests in the entry-point test, on the real database (`trpc-backend-tests` Review item 16). A task on a service names a service test only for a branch no entry-point test reaches, and names that branch.
- Each entry-point call the checklist adds or changes (a procedure, an MCP tool, an eve tool, a workflow step) gets one statement-budget task, on the call's widest path; a second input shape of the same call gets no budget. List the statements the path needs, one per row set read or written, and write the count and the list into the task. The builder's test asserts that exact count on the real database (`trpc-backend-standards` § "Queries & performance"; `trpc-backend-tests` Review item 14). Derive the list from the spec and the repo audit, never from a run.
- No task asks for a test of the call trace (`trpc-backend-tests` Review item 15). The trace is a development aid; the statement-budget task covers the queries.
- Each `### <source file>` heading names one file, and one file holds one concern (`trpc-backend-standards` § Structure, "One file, one concern"): `<concern>.service.ts`, `<resource>.repo.ts`, `<resource>.router.ts`. A task that adds a second concern to a file goes under a second heading. Never plan one `<feature>.service.ts` that holds every service of the feature.
- A checklist that renames or removes a machine's state, or takes away a transition, carries one task: the old state keeps a transition forward for the rows that rest on it, and the machine test lists every stage value the store has ever held and proves each one moves forward (`state-machines` Part B; its Review item 16). List the stored values from the repo audit of the machines that shipped, never from memory.
- If the implementation checklist creates a new app or package, list its setup in Scope: package.json with the standard scripts, tsconfig, vitest setup, drizzle config, `db/schema/`.
- `## Done` holds only what the builder can prove with output it can paste: a test run, a command, or the diff. A spec-stated check that only a human can perform goes under `## Manual verification` — the developer runs it, not the builder. In a checklist with only a `## Backend` section, `## Manual verification` is never empty: at least one step a person performs on the running app, because the checklist is a slice. In a checklist that also has a `## Frontend + Integration` section, the `## E2E tests` lines take that place.
- A Done item that proves a database command (`db:push`, `db:seed`) is met by the output the command prints on every run, never by a first-run line or a one-time secret (Step 5, check 17). The builder runs the command itself against the dev database; the developer is never asked to.
- When the slice also has a `## Frontend + Integration` section, the two sections share one file: `## Backend` first, then `## Frontend + Integration`, then `## E2E tests`, then one `## Done` at the end that merges both templates' items. Each section's task line covers only its own boxes. The backend run proves the Backend items and commits them locally; the frontend run, in the same session, proves the rest, pushes the branch once and opens the one PR.
- A check the repo runs from a script is the builder's, even when it needs a key. When the script does not load its keys, the checklist's first task makes it (`dotenv -e .env -- …`), and the check is a Done item. Only a check with no script (a browser, a device, a person) is manual. The eval scripts (`eve eval`, mock or live) and a real turn (a message sent to the dev server, and the `eve traces` of it) are the exceptions: they call a model, so they are never a Done item and a builder never runs them. They go under `## Manual verification`, as the developer's own run from the chat interface. No task writes an eval either: the files under `evals/` are the developer's (`eve-agent` § Evals).

#### Template

Copy the template below. Replace each `<placeholder>` with this implementation checklist's content. Save it as `docs/<project>/checklists/NN-<slug>.md`.

```markdown
# NN — <checklist name>

## Scope

<What this builds.> Spec: `docs/<spec>.md`, section <section>.
Target: <app or package>, feature <slug>. Builds on: <earlier checklists, or none>.
Type: <Conventional Commits type>. Branch: `<type>/<slug>`.

Setup (only when this checklist creates a new app or package):
- <the setup items from the How to fill it rules>

## Backend

### <source file>

- [ ] <one task: an observable behavior with expected values from the spec>
- [ ] <the call> runs exactly <N> statements: <one line per statement, naming the row set it reads or writes>

## Manual verification

- <command the developer runs>

## Done

- [ ] Every task box in `## Backend` is checked and shown.
- [ ] The full suite is green: the push's test summary pasted, or, when the repo pushes straight to main, the pushed commit's CI run id and `success` pasted.
- [ ] `git log` shows one commit per task, or the handoff's Deviations names each commit that holds two tasks.
- [ ] `docs/<project>/handoffs/NN-<slug>.md` exists.
- [ ] <verification the spec states and the builder can prove, copied word for word>
- [ ] The handoff's `## Review` section holds the one `review-backend-feature` verdict, pasted whole: its count lines and its fail lines.
- [ ] The handoff's `## Review` section names the one commit, made after that review, that fixes its `fail` lines, or says `No fail line.` The review ran once; a second review is never run and never required.
- [ ] Tracker Status flipped to Done.
- [ ] PR open with its URL, opened as the `open-feature-pr` skill specifies, or the commit on main when the repo pushes straight to main.
```

## The checks of step 5

1. No `## Manual verification` item names a script the repo can run, except the eval scripts and a turn sent to a model with its `eve traces`, which stay there. Any other one moves to `## Done`, with the task that makes the script load its own keys when it needs them.
2. Every `## Done` item that proves a command is met by output the command prints on every run. No item demands a first-run line (`added`), a one-time secret, a URI shown once, or output from an earlier session: a builder runs the command again after a compaction or a retry, and the item must still pass. A seed item reads: `pnpm db:seed ran against the dev database in this transcript: its summary line pasted (the added line, or the already-on-file line), any secret redacted.` The builder runs `db:push` and `db:seed` itself; no item and no Manual verification step hands them to the developer.
