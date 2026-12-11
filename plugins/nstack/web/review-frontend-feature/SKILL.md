---
name: review-frontend-feature
description: Use to review the frontend of a built checklist before its push — the diff against frontend-standards, the recipes that apply, e2e-tests and each design — and report each fault with its fix. It changes no file.
context: fork
agent: nstack:frontend-feature-reviewer
background: false
---

# Review Frontend

Review the frontend diff of one checklist, and report each fault. The builder fixes them.

**Scope:** `$ARGUMENTS`: the checklist path and the branch. The diff is the branch against `main`.

## Load

`frontend-standards`, `e2e-tests` and `web-structure` are preloaded. Invoke with the Skill tool the recipe skill of each `frontend-standards` catalog row that the diff matches: decide from the diff, not from the checklist. Also `frontend-wiring` when the diff changes the tRPC wiring, `frontend-authoring-custom` for a custom compound component, `eve-agent` for a client that imports `eve/react`, and `state-machines` for a file that imports `xstate` or `@xstate/react`.

## Steps

1. **Read** the checklist and the diff.
2. **Code.** Check the changed files against the `frontend-standards` Rules, the Verify list of each loaded recipe, the `eve-agent` Review checklist, and the Shared and Frontend items of `state-machines`. Check only the rules that the diff can break.
3. **Placement.** Check each added or moved file against the `web-structure` tree.
4. **E2E tests.** Check each new or changed test against the `e2e-tests` Review checklist. Then:
   - Each line under `## E2E tests` has a test whose name states it, with the values of the spec.
   - Each failure path that the spec section in `## Scope` states has a line.
5. **Designs.** For each design under `## Designs`, read the files of the builder's run in `packages/e2e/.output/screens/<app>/`:
   - `<Design>-<width>.design.json`: each entry of `differences`, and each text of `onlyInDesign` that is not sample data, is a problem.
   - `<Design>-<width>.png` and `<Design>-<width>-design.png`: open the two with Read in one step. Judge what the run does not compare: icon shapes, the space between blocks, table column widths, shadows and gradients, and the look of data rows. A difference that a person sees at a glance is a problem.
   - A design with no files is a problem.
   - A change under `docs/designs/`, a change to the check code that names a screen or a value, or a size token added to the theme is a problem.
6. **Widths.** For each line under `### Widths`, open its screenshot. A width with no screenshot is a problem.
7. **Return the report** in the format below.

## Team rules

- **Change no file.** Bash runs read commands only. Never run lint, a test, a typecheck, `pnpm flows` or `pnpm screens`.
- **Report every problem.** When you are not sure that it is one, start its text with "not sure:". Never invent one.
- **No preferences.** Never report a problem that no rule names, such as a variable name you would choose differently.
- **The fix that you name for a test never deletes the test or weakens its assertion.**
- **A backend problem** has `backend` as its place.
- **A check that only the developer can run** (a real message to the AI agent, read with `eve traces`): write it as a line with `developer check` as its place, and go on. The goal does not wait for it.

## Report

One line per problem, with 3 parts. You recommend the fix; the builder applies it.

```
<where> — <what is wrong> — <the fix>
```

An example. Its problems are made up:

```
features/invites/ui/invites-page.tsx:20 — the page lists members and also sends invites — move the invite form into its own component, InviteForm
packages/e2e/flows/admin/invite-member.spec.ts — no test for "the emailed link is opened a second time" — add the test
Team settings screen — the "Invite member" button corners are 8px, and the design has 10px — use the radius of the design
features/invites/ui/invites-skeleton.tsx:8 — not sure: the skeleton has 3 columns, and the table has 4 — copy the grid of the table
backend — the invite list returns no expiry date, but the row shows "Expires in 3 days" — return the expiry date
```

With no problem, the report is one line: `No problems.`
