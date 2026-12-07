# General skills checklist

Work the steps in order. One step at a time. Tick a box only when its proof is in the transcript.

## The target

- **General skills** are one text for each stack: `implementation-planner`, `implement-steps`, `open-feature-pr`. Their text names no stack and no skill of a stack. They have no file for a stack.
- **Web** builds with the web skills only.
- **Mobile** builds with the six mobile skills only. A mobile command names no web skill.

## The fault

Release 2.7.0 put a switch into five skills: "Find the stack", a `web.md` and a `mobile.md`. This put mobile text into the general skills and into two web build skills (`implement-backend`, `implement-frontend`).

## Step 1: Remove the switch

- [x] `implement-backend` and `implement-frontend` are one web `SKILL.md` each, as before 2.7.0. Their `web.md` and `mobile.md` are removed.
- [x] `implementation-planner`, `implement-steps` and `open-feature-pr` have no "Find the stack" part, no `web.md` and no `mobile.md`.

## Step 2: Make the three general skills agnostic

- [x] List each name of a stack in the three texts: a skill, a command, a tool, a folder. The list is in this file, under "The stack names".
- [x] For each name of the list, write where the general skill gets it from: the checklist, the `CLAUDE.md` of the repo, or a skill of the stack. One line for each name.
- [x] `implementation-planner`: one text with no name of the list.
- [x] `implement-steps`: one text with no name of the list.
- [x] `open-feature-pr`: one text with no name of the list.
- [x] Each web skill and each mobile skill that gives a stack part to a general skill has that part.

## Step 3: The build of a mobile checklist is in the mobile skills

- [x] `mobile-backend` has the build steps of the `## Backend` section of a checklist.
- [x] `mobile-ui` has the build steps of the `## Frontend + Integration` section of a checklist.
- [x] The planner writes a mobile command that names `mobile-backend` and `mobile-ui`, and no web skill.
- [x] The build of a mobile checklist has no flow, no emulator and no build of the app: the planner writes no `Flow:` line, and no build step runs `bun test/e2e-build.ts` or `bun test/e2e.ts`. The flows of `mobile-tests` are written and run only when the developer asks. Reason: a 16 GB machine cannot carry the emulator and the Gradle build during a build session.

## Step 4: Prove it

No evals. The proof is a new session with a real task, as in `mobile-skills-validation.md`.

The proof of 2026-12-07: ten new sessions with the skills of this repo. Two planner runs (the web test spec, the mobile test spec) wrote a checklist and a tracker. Eight read-only runs started `open-feature-pr`, `implement-backend`, `implement-frontend` and `implement-steps` on the web test project, and `mobile-backend`, `mobile-ui`, `implement-steps` and `open-feature-pr` on the mobile test project. Each run loaded the skills of its stack and no skill of the other stack. Not proved: a mobile build to its push.

- [x] Web: the planner writes the same tracker and checklist for the web test spec as before 2.7.0.
- [x] Web: `implement-backend`, `implement-frontend`, `implement-steps` and `open-feature-pr` each start the same work on the web test project as before 2.7.0.
- [x] Mobile: the planner writes a tracker and a checklist for the mobile test spec. Each command names only mobile skills and general skills.
- [x] Mobile: `mobile-backend` and `mobile-ui`, each with the path of a checklist, start the build steps.
- [x] No text of a general skill has a name of the list of step 2: a search proves it.

## Step 5: Release

- [x] `README.md`, `docs/spec-driven-workflow.md` and `docs/mobile-checklist.md` say what the skills now do.
- [ ] One commit for each step above. Then the version commit, the push, and the update of the installed plugin.

## Step 6: The first mobile project

- [ ] The checklist and the tracker that 2.7.0 wrote are deleted.
- [ ] The developer starts a new session. The planner runs in that session.

## The stack names

Each line is a part of the text that names a stack. "Lines" are the lines of the `SKILL.md` at commit `2a014c7`.

### `implementation-planner` (332 lines; about 110 are general)

General, stays in the text: step 1 (read the spec), step 3 (the gaps), the slice rules of step 4 (one checklist is one slice, 15 tasks, a TDD checklist or a step checklist, the type), the tracker, the checks 1 to 8, 10, 15 and 18 of step 5, "When a step fails", the tracker template.

| Lines | The stack part | Names in it |
| --- | --- | --- |
| 18 | The baseline of the repo | `.lefthook/pre-push/e2e.sh`, the Playwright config, `/nstack:web-scaffold-repo` |
| 45, 49 | The test skills to load, and the recipe walk | `trpc-backend-tests`, `e2e-tests`, `frontend-standards`, `recipe-*`, jsdom |
| 53 | The place and the form of a design | `docs/designs/<Screen>.dc.html` |
| 59 to 81 | The four /goal commands | `implement-backend`, `implement-frontend` |
| 95 to 106 | The checks 9, 11 to 14, 16, 17, 19, 20 of step 5 | `eve traces`, the recipes, the machine reader module, `pnpm db:seed`, `e2e-tests`, `browser-check` |
| 122 to 181 | The format of a `## Backend` section | `trpc-backend-tests`, `trpc-backend-standards`, the statement budget, `state-machines`, `eve eval`, `review-backend-feature` |
| 183 to 260 | The format of a `## Frontend + Integration` section | the `F`, `V` and `E` lines, `packages/e2e/flows/`, `pnpm screens`, `pnpm flows`, shadcn, `review-frontend-feature` |
| 262 to 310 | The format of a step checklist | `trpc-backend-standards`, `frontend-standards`, the two review skills, the `test:run` script |

### `implement-steps` (73 lines)

General, stays in the text: the baseline, the steps in order, the walk of the rules, the one review, the Done items, the push, the proof, "Reads", "When a step fails".

| Lines | The stack part | Names in it |
| --- | --- | --- |
| 12, 16, 20 | The rules skills of a Domain | `trpc-backend-standards`, `backend-entry-points`, `frontend-standards`, the recipes, `web-structure`, `state-machines` |
| 18 | The standing checks | the `test:run` and `typecheck` scripts, `APP=<app> pnpm flows` |
| 21 | The review skill of a Domain | `review-backend-feature`, `review-frontend-feature` |
| 17, 24 | The branch and the PR | a branch for each checklist |

### `open-feature-pr` (124 lines)

General, stays in the text: the branch and the title, the body template, the language rules, "Check before you open", "Open it", and the order of "Straight to main" (rebase, tests, push, show the commit, watch the CI run, deploy when the feature is whole).

| Lines | The stack part | Names in it |
| --- | --- | --- |
| 10 | The entry conditions | the `E<n>` lines, `pnpm flows` |
| 17 | What the push hook and the CI run | the flow suite of `e2e-tests`, the lint, the build |
| 19 | The migration conflict of a rebase | the Drizzle journal, `drizzle-kit generate` |
| 20 | The tests before the push | `pnpm test:changed` |
| 24, 25 | The CI run and the deploy | the `ci` workflow, Vercel |
| 104 to 124 | "When a step fails" | the migration journal, `e2e-tests`, the `test` matrix, Vercel |

## Where each stack part comes from

`CLAUDE.md` in the root of a repo has one line: `Build skills: <backend build skill>, <frontend build skill>`. A general skill invokes a build skill with an argument, and the build skill gives one file.

| The stack part | The file | Web | Mobile |
| --- | --- | --- | --- |
| The baseline of the repo | `plan.md` of the backend build skill | `implement-backend` | `mobile-backend` |
| The test skills to load | `plan.md` of each build skill | `implement-backend`, `implement-frontend` | `mobile-backend`, `mobile-ui` |
| The designs | `plan.md` of the frontend build skill | `implement-frontend` | `mobile-ui` |
| The names in the /goal commands | the `Build skills:` line | `implement-backend`, `implement-frontend` | `mobile-backend`, `mobile-ui` |
| The format of a `## Backend` section, and its checks | `plan.md` of the backend build skill | `implement-backend` | `mobile-backend` |
| The format of a `## Frontend + Integration` section, and its checks | `plan.md` of the frontend build skill | `implement-frontend` | `mobile-ui` |
| The rules skills, the walk, the review skill, the standing checks and the branch rule of a step checklist | the part "A step checklist" of `plan.md` of the build skill of the Domain | `implement-backend`, `implement-frontend` | `mobile-backend`, `mobile-ui` |
| The entry conditions, the hook, the CI run, the tests before a push, and the stack failures of a push | `push.md` of the backend build skill | `implement-backend` | `mobile-backend` |
| The build steps of a checklist section | the build skill | `SKILL.md` of `implement-backend`, `implement-frontend` | `build.md` of `mobile-backend`, `mobile-ui` |
