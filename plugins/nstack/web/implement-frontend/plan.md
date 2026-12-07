# The plan file of implement-frontend

For the implementation planner. It has the test skills of the `## Frontend + Integration` section, the rule of a slice with a screen, the designs, the format of that section, the facts of a step checklist with `Domain: frontend`, and the checks of step 5 for that section.

## The test skills

Invoke `e2e-tests` with the Skill tool before you write the first `## Frontend + Integration` section or `## E2E tests` section. Its Review checklist defines the tests the builder writes: write every task and every `E<n>` line so its tests can pass that checklist. There is no component-test layer: no task and no line asks for a jsdom test. Also invoke the `frontend-standards` skill, walk its recipe catalog row by row against the slice, and invoke each `recipe-*` skill whose row matches. Do this even when the request asks for one section only. The **How to fill it** list below says what the tasks take from the recipes.

## A slice with a screen

Every TDD checklist with a `## Frontend + Integration` section has an `## E2E tests` section with at least one `E<n>` line: a step a person performs on the running app, which an end-to-end test performs for them. A checklist that cannot name one is not a slice: merge its work into the slice that makes it visible. The `E<n>` lines of `## E2E tests` are not tasks and do not count toward the limit of 15.

## The designs

When designs come with the spec, list each design of the slice in a `## Designs` section in the frontend checklist, as the **TDD implementation checklist — frontend** section of this skill specifies. A design is its source file (`docs/designs/<Screen>.dc.html`), which a browser draws: never a picture, and never a transcription of one. Open the source file of every design you list, in this session. A design the spec references that has no source file in the repo is a Step 3 gap — ask the developer for the source.

## A step checklist with `Domain: frontend`

- The rules skills: `web-structure`, `frontend-standards`, then the recipe skill of every catalog row that matches the files the steps touch. Also `state-machines`, when the steps touch a file that imports `xstate` or a file under a `machine/` folder.
- The walk: the `## Rules` of `frontend-standards` and the Verify list of every recipe that step 1 loaded. When the diff touches a file that imports `xstate` or a file under a `machine/` folder, also the Shared items and the domain's items of the `state-machines` Review checklist, with its Gates. Then the tree and the Placement rules of `web-structure` over every file that the diff adds or moves: move a misplaced file now.
- The review skill: `review-frontend-feature`, with the checklist path and the branch as its arguments. A diff with no test changes passes the test-skill items trivially; that is expected.
- The standing checks: the `test`/`test:run` and `typecheck` scripts of the affected packages, and the flows of the affected app (`APP=<app> pnpm flows`): no component test exists, so the flows prove that the screens still work.
- The branch rule: create the branch that `## Scope` names (`<type>/<slug>`) off an up-to-date `main`. If the session is already on that branch, continue on it. Never commit to `main` or an unrelated branch.

## The format of the `## Frontend + Integration` section

How to write an implementation checklist for frontend work that changes what the software does. The builder (implement-frontend) builds the screens one task at a time, makes each screen look like its design, and then writes and runs the end-to-end tests of the checklist.

#### How to fill it

- Copy the spec's wording verbatim. Do not invent labels, headings, or microcopy.
- The section has three lists. `F<n>` items under **Behavior** are the tasks: each one is a behavior the builder builds, with one commit. `V<n>` items under **Responsive** are the widths that have no design. `E<n>` lines under `## E2E tests` are the end-to-end tests that prove the slice.
- An `F<n>` task is one observable behavior in the words of the spec: what the person sees and does, and what the screen shows after. It is never a test file, and it has no test of its own: no jsdom test, no mocked network. The `E<n>` lines prove it.
- Each failure path and each empty state the spec states is a behavior: give it its own `F<n>` task, and its own `E<n>` line.
- When designs come with the spec, add a `## Designs` section: one `D<n>` line per design of the slice. A line names the design, the state of the app that shows it (a route, or the `E<n>` line whose step opens it), and the source file. A dialog, a sheet, an empty state and an error state each have their own design and their own line. Never transcribe a design into statements, and never write a value read off it: the source file holds each value, and the design check of `e2e-tests` compares the built screen with it.
- When you write a `## Designs` section, add this item to `## Done`: `- [ ] One verdict per D item pasted: the line of its design run (the pnpm screens line, or the flow step with expectDesign or shot); for each difference that the run prints, fixed with file:line or stock part with the name of the stock shadcn part; and pass or fixed with file:line for the five things the run does not compare.` It makes the builder's design check visible to the /goal watcher.
- A design has one width. Write one `V<n>` item per width that the screen must work at and that has no design: `V1 At 375 the table scrolls in its own container`. The builder saves a screenshot at that width and reads it.
- Write the `## E2E tests` section as the **The list first, the test code after the build** section of the `e2e-tests` skill (invoked in Step 4) states. One `E<n>` line per step of the flow in order, per failure path the spec states, per edge case a person can cause (an empty list, a second click, Back, a reload in the middle of the flow, a link opened a second time), and per event a person can send in each state of a machine the screen shows. Take the events from the machine file, never from memory. Each line states the step or the case and its outcome in the person's words, with the expected text from the spec. Do not drop a line to save work: an agent writes the tests.
- A case that a browser cannot cause (the server time, a provider that fails, two people on one row, a cron job) is never an `E<n>` line. It is a `## Backend` task.
- Name the flow file above the lines: `packages/e2e/flows/<app>/<flow>.spec.ts`. A slice that extends a flow of an earlier checklist names that file.
- A line sits in the checklist whose build makes it possible to pass. A line that needs the work of more than one checklist sits in the last of them and ends with the checklists it proves: `E3 the invited person sets a password and opens the app. Proves: 05, 06.` The earlier checklist keeps only the lines it can pass alone (`the invite shows as pending`).
- The `E<n>` lines are not tasks: they do not count toward the limit of 15, and the builder commits the flow file once, after the build.
- Before you write the first `F<n>` task, invoke the `frontend-standards` skill and walk its catalog row by row against the slice. For every row that matches, invoke that row's `recipe-*` skill, and write the tasks to agree with it. A behavior that a recipe's Don't list forbids is never a task. Work that a recipe puts on the server — the rows a search, a filter, a sort or a page keeps — is a `## Backend` task plus an `F<n>` task for what the user sees. A prototype or a design shows what the user sees; it never decides where the work runs.
- Never write "the recipe is …" into `## Scope`. The builder walks the whole catalog itself, and one named recipe reads as the whole answer.
- A task that shows a machine's stage (a tab per stage, a stage label or badge, a stage filter) names the machine's reader module as the source of the stage's name and of the set of stages (`state-machines` Part C), even when the screen reads only a stored status column. Invoke the `state-machines` skill before you write it. A name the screen needs that the state's `meta` does not hold is a task on the machine, in the same checklist. In Step 2, search the repo for the machine's stage values and names; each map, list or union of them that a screen keeps is a task in the same checklist, which replaces it with the reader module's export.
- When the slice needs backend work, its `## Backend` section, written per the backend reference, comes first in the same file, and the file ends with `## E2E tests` and one `## Done` that merges both templates' items. The builder adds `## Backend` items only for a gap it discovers while integrating.
- `## Done` holds only what the builder can prove with output it can paste: a test run, a command, or the diff. The developer checks no screen and clicks through no flow: a step a person performs on the running app is an `E<n>` line. `## Manual verification` exists only for a check that no script can run, and the section is left out when the spec states none.
- A check the repo runs from a script is the builder's, even when it needs a key. When the script does not load its keys, the checklist's first task makes it (`dotenv -e .env -- …`), and the check is a Done item. The eval scripts (`eve eval`, mock or live) and a real turn (a message sent to the dev server, and the `eve traces` of it) are the exceptions: they call a model, so they are never a Done item, never an `E<n>` line, and a builder never runs them. They go under `## Manual verification`, as the developer's own run from the chat interface.

#### Template

Copy the template below. Replace each `<placeholder>` with this implementation checklist's content. Save it as `docs/<project>/checklists/NN-<slug>.md`.

```markdown
# NN — <checklist name>

## Scope

<What this builds.> Spec: `docs/<spec>.md`, section <section>.
Target: <app>, feature <slug>. Builds on: <earlier checklists, or none>.
Type: <Conventional Commits type>. Branch: `<type>/<slug>`.

## Designs

<Only when designs came with the spec; omit the section otherwise.>
The design is the source file. Each line says which state of the app shows it. The built screen looks like the design: the builder reads the source before it builds, and the design check compares the two.

- D1 `<Screen>` — <route `/path`, or the E line whose step opens it> — `docs/designs/<Screen>.dc.html`

## Frontend + Integration

### Behavior

- [ ] F1 <one task: an observable behavior in the words of the spec>

### Responsive

- [ ] V1 <one check at a width that has no design, with the width>

## E2E tests

Flow file: `packages/e2e/flows/<app>/<flow>.spec.ts`. The builder writes these tests after the build, as the `e2e-tests` skill states.

- [ ] E1 <a step, a failure path or an edge case, and its outcome, in the person's words>

## Manual verification

<Only for a check that no script can run; omit the section otherwise.>

## Done

- [ ] Every F item above is checked and shown; every V item is checked with the path of its screenshot.
- [ ] Every E item is checked: each line has a test or a `test.step` of that name, and `pnpm flows` printed its `N passed` line in this transcript.
- [ ] The full suite is green: the push's test summary pasted, or, when the repo pushes straight to main, the pushed commit's CI run id and `success` pasted.
- [ ] `git log` shows one commit per task, or the handoff's Deviations names each commit that holds two tasks.
- [ ] `docs/<project>/handoffs/NN-<slug>.md` exists.
- [ ] <verification the spec states and the builder can prove, copied word for word>
- [ ] The handoff's `## Review` section holds the one `review-frontend-feature` verdict, pasted whole: its count lines and its fail lines.
- [ ] The handoff's `## Review` section names the one commit, made after that review, that fixes its `fail` lines, or says `No fail line.` The review ran once; a second review is never run and never required.
- [ ] Tracker Status flipped to Done.
- [ ] PR open with its URL, opened as the `open-feature-pr` skill specifies, or the commit on main when the repo pushes straight to main.
```

## The checks of step 5

1. When designs came with the spec, each frontend TDD implementation checklist must have a `## Designs` section. Every `D<n>` line names a source file that exists in the repo, and names a route or an `E<n>` line that shows that state. No line names a picture, and no line transcribes a design.
2. Every TDD implementation checklist with a `## Frontend + Integration` section has an `## E2E tests` section with at least one `E<n>` line, and one with only a `## Backend` section has a `## Manual verification` section with at least one step. One without it is not a slice: merge its work into the checklist that makes it visible, and renumber nothing that was already in the tracker. A checklist of an older planner that is in the tracker, is not `Done`, and has a `## Frontend + Integration` section with no `## E2E tests` section gets the section in this run, from the spec, before a builder starts it, and its Done item for the flow becomes the `Every E item is checked` item. Change none of its tasks.
3. Every frontend task agrees with each recipe whose catalog row matches the slice. No task has the browser search, filter, sort or page rows that it already fetched; that work is a `## Backend` task on the list procedure.
4. Every task that shows a machine's stage (a tab per stage, a stage label or badge, a stage filter) says that the stage's name and the set of stages come from the machine's reader module, and no task has a screen write its own list or map of them. Every copy that the repo audit found (a map, list or union of the machine's stage values or names, on any screen) has a task that replaces it with the reader module's export.
5. Every `## E2E tests` section covers its flow as the **The list first, the test code after the build** section of `e2e-tests` states: each step in order, each failure path the spec states, each edge case a person can cause, and each event a person can send in each state of a machine the screen shows. Each `E<n>` line states a step or a case and its outcome in the person's words. No line is a case that a browser cannot cause: that case is a `## Backend` task. A line that needs more than one checklist sits in the last of them and ends with `Proves: NN, NN`.
6. No task, no line and no Done item asks for a component test, a jsdom test, a mocked network or a `browser-check` verdict, and no `## Manual verification` step is a click-through of the app: an `E<n>` line covers it.
