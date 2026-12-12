# The plan file of implement-backend

For the implementation planner: the baseline of the repo, the skill to load, the facts of a step checklist with `Domain: backend`, and the template of the backend part of a checklist.

## The baseline of the repo

The repo needs `CLAUDE.md` (it says whether work goes straight to main), `.github/workflows/ci.yml`, `lefthook.yml`, `.lefthook/pre-push/e2e.sh`, `.env.example` and `packages/e2e/playwright.config.ts`. When one is missing, stop and tell the developer to run `/nstack:web-scaffold-repo`.

## Load before you write

Invoke `trpc-backend-tests`. Each task must be one that its Review checklist accepts.

## A step checklist with `Domain: backend`

- The rules skills: `web-structure`, `trpc-backend-standards` and `backend-entry-points`. Also `state-machines` when the steps touch `xstate` or a `machine/` folder.
- The review skill: `review-backend-feature`, with the checklist path and the branch.
- The standing checks: the `test` and `typecheck` scripts of the affected packages.
- The branch rule: the branch that `## Scope` names, off `main`.

## Template

Save it as `<target>/features/<feature>/checklists/NN-<slug>.md`. When the slice also has frontend work, the frontend sections follow `## Backend`, and the two share one `## Done`.

```markdown
# NN — <checklist name>

## Scope

<What this builds.> Spec: `docs/<spec>.md`, section <section>.
Target: <app or package>, feature <slug>. Builds on: <earlier checklists, or none>.
Type: <type>. Branch: `<type>/<slug>`.
<!-- When this checklist creates a new app or package, list its setup here: package.json
     with the standard scripts, tsconfig, the vitest setup, the drizzle config, db/schema/. -->

## Backend

### <source file>
<!-- One concern per file: <concern>.service.ts, <resource>.repo.ts, <resource>.router.ts.
     One task per behavior, in the words of the spec; each failure path is its own task.
     A task is never only a test: its test cases go in the task that builds the behavior.
     A behavior that an entry point exposes is tested through that entry point.
     A machine state that is renamed or removed keeps a transition forward, and one task
     proves that each stage value the store has held still moves on. -->

- [ ] <the behavior, with the expected values of the spec>
<!-- One statement budget for each entry-point call that this checklist adds or changes,
     on its widest path. List the statements from the spec, never from a run. -->
- [ ] <the call> runs exactly <N> statements: <one line per row set it reads or writes>

## Manual verification
<!-- Only what no script can run, such as an eval or a real message to the model.
     A checklist with no frontend part has at least one step a person does in the app. -->

## Done
<!-- Only what a command can prove. An item accepts the output that its command prints on
     every run, never a first-run line or a one-time secret. A script that needs keys gets
     a first task that makes it load them (dotenv -e .env -- …). -->

- [ ] Every task in `## Backend` is checked.
- [ ] The full suite is green: the push's test summary, or the pushed commit's CI run is `success`.
- [ ] `git log` shows one commit per task.
- [ ] <verification the spec states that a command can prove>
- [ ] The one `review-backend-feature` review ran, and its fix commit exists, or it found nothing.
- [ ] Tracker Status is Done.
- [ ] The PR is open, as `open-feature-pr` says, or the commit is on main.
```
