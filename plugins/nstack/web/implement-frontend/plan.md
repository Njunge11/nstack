# The plan file of implement-frontend

For the implementation planner: the skills to load, the template of the frontend part of a checklist, and the facts of a step checklist with `Domain: frontend`.

## Load before you write

Invoke `e2e-tests` and `frontend-standards`, then the recipe skill of each catalog row that the slice matches. Write the tasks to agree with the recipes.

## A step checklist with `Domain: frontend`

- The rules skills: `web-structure`, `frontend-standards`, and the recipe skill of each catalog row that the steps touch. Also `state-machines` when the steps touch `xstate` or a `machine/` folder.
- The review skill: `review-frontend-feature`, with the checklist path and the branch.
- The standing checks: the `test` and `typecheck` scripts of the affected packages, and `APP=<app> pnpm flows`.
- The branch rule: the branch that `## Scope` names, off `main`.

## Template

When the slice also has backend work, its `## Backend` section (from the backend plan file) comes first, and the two share one `## Done`.

```markdown
# NN — <checklist name>

## Scope

<What this builds.> Spec: `docs/<spec>.md`, section <section>.
Target: <app>, feature <slug>. Builds on: <earlier checklists, or none>.
Type: <type>. Branch: `<type>/<slug>`.

## Designs
<!-- Only when designs came with the spec. One line per design, also for each dialog,
     empty state and error state. Name the source file; never copy a value from it.
     A design with no source file in the repo is a gap: ask the developer. -->

- D1 `<Screen>` — <route, or the E line that opens it> — `docs/designs/<Screen>.dc.html`

## Frontend + Integration

### Behavior
<!-- One task per behavior the person sees, in the words of the spec. Each failure path
     and each empty state is its own task. Search, filter, sort and paging run on the
     server: that part is a ## Backend task. A screen that shows a machine's stage takes
     the stage names from the machine's reader module; each copy of them in the repo
     gets a task that replaces it. -->

- [ ] F1 <the person does X; the screen shows Y>

### Responsive
<!-- Only widths that have no design. -->

- [ ] V1 At <width>, <what must hold>

## E2E tests

Flow file: `packages/e2e/flows/<app>/<flow>.spec.ts`
<!-- One line per step of the flow, failure path and edge case, in order. A line that
     needs several checklists sits in the last one and ends with "Proves: NN, NN". -->

- [ ] E1 <the person does X, and sees Y>

## Manual verification
<!-- Only what no script can run, such as an eval or a real message to the model.
     Omit the section otherwise. -->

## Done

- [ ] Every F, V and E item is checked; each V item with the path of its screenshot.
- [ ] Each D item has its design run, and each difference it printed is fixed or is on a stock shadcn part.
- [ ] The full suite is green: the push's test summary, or the pushed commit's CI run is `success`.
- [ ] `git log` shows one commit per task.
- [ ] <verification the spec states that a command can prove>
- [ ] The one `review-frontend-feature` review ran, and its fix commit exists, or it found nothing.
- [ ] Tracker Status is Done.
- [ ] The PR is open, as `open-feature-pr` says, or the commit is on main.
```
