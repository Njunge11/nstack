# The plan file of implement-backend

For the implementation planner: the skill to load, the facts of a step checklist with `Domain: backend`, and the template of the backend part of a checklist.

## Load before you write

Invoke `trpc-backend-tests`. Each task must be one that a test of its rules can prove.

## A step checklist with `Domain: backend`

- The rules skills: `web-structure`, `trpc-backend-standards` and `backend-entry-points`. Also `state-machines` when the steps touch `xstate` or a `machine/` folder.
- The review skill: `review-backend-feature`, with the checklist path and the branch.
- The standing checks: the `test` and `typecheck` scripts of the affected packages.
- The branch rule: the branch that `## Scope` names, off `main`.

## Template

Save it where the `web-structure` skill places a checklist. When the slice also has frontend work, the frontend sections follow `## Backend`, and the two share one `## Done`.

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
<!-- One task per behavior, in the words of the spec; each failure path is its own task.
     A task is never only a test: its test cases go in the task that builds the behavior. -->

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
     a first task that makes it load them (dotenv -e .env -- …).
     The Done items that every TDD checklist has come from the implementation planner. -->

- [ ] Every task in `## Backend` is checked.
```
