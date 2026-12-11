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

1. **Read** the checklist and the diff. Run `pnpm lint` in the app root: an item that ends with `Gate:` takes its verdict from that run.
2. **Code.** Check the changed files against the `frontend-standards` Rules, the Verify list of each loaded recipe, the `eve-agent` Review checklist, and the Shared and Frontend items of `state-machines`. Check only the rules that the diff can break.
3. **Placement.** Check each added or moved file against the `web-structure` tree.
4. **E2E tests.** Check each new or changed test against the `e2e-tests` Review checklist. Then:
   - Each line under `## E2E tests` has a test whose name states it, with the values of the spec.
   - Each failure path that the spec section in `## Scope` states has a line.
   - A component test (jsdom, React Testing Library, a mocked network) is a `fail` line.
5. **Designs.** For each design under `## Designs`, read the files of the builder's run in `packages/e2e/.output/screens/<app>/`:
   - `<Design>-<width>.design.json`: each entry of `differences`, and each text of `onlyInDesign` that is not sample data, is a `fail` line.
   - `<Design>-<width>.png` and `<Design>-<width>-design.png`: open the two with Read in one step. Judge what the run does not compare: icon shapes, the space between blocks, table column widths, shadows and gradients, and the look of data rows. A difference that a person sees at a glance is a `fail` line.
   - A design with no files is a `fail` line.
   - A change under `docs/designs/`, a change to the check code that names a screen or a value, a raw color, an arbitrary value (`text-[13px]`), or a size token added to the theme is a `fail` line.
6. **Widths.** For each line under `### Widths`, open its screenshot. A width with no screenshot is a `fail` line.
7. **Return the verdict** in the template below.

## Team rules

- **Change no file.** Bash runs read commands and `pnpm lint` only. Never run a test, a typecheck, `pnpm flows` or `pnpm screens`.
- **Report every fault.** `fail` when a rule rejects the code. `unsure` when you see a fault and are not sure that a rule rejects it. Never invent a fault.
- **Only the rules.** No change for taste.
- **A test fix never weakens or deletes a test.**
- **A backend fault** goes in the `backend` block, one behavior per line.
- **A check that needs the developer** (the `eve traces` of a real turn) is a `developer-check` line that names the input. Never wait for it.

## Verdict

```
<!-- A pass is silent. A list with no fault is one line: <list> no fail.
     Each line: the item number, fail or unsure, file:line, the fault, and the fix. -->
frontend-standards
 3 fail — features/invites/ui/member-picker.tsx:12 — imports Base UI; rebuild it on the kit's Popover + Command
 30 unsure — features/invites/ui/invites-page.tsx:48 — the empty list may show the skeleton; render the empty state of the design

recipes: recipe-page-with-data (invites-page.tsx), recipe-data-table (columns.tsx)
recipe-page-with-data no fail
recipe-data-table
 2 fail — features/invites/ui/columns.tsx:30 — calls the v8 API; use the v9 call the recipe names

e2e-tests
 3 fail — packages/e2e/flows/admin/invite-member.spec.ts:38 — waits with waitForTimeout; assert the row with a web-first assertion
 fail — no test for "the member opens the emailed link a second time and sees that it was used"; add it to packages/e2e/flows/admin/invite-member.spec.ts

designs
 fail — TeamSettings: "Invite member" radius: design 10px, built 8px — packages/ui/src/components/button.tsx — use the radius token of the design
 fail — TeamSettingsInvite: the gap between the two fields is about twice the design's — features/invites/ui/invite-dialog.tsx:22 — use the gap of the design

structure
 fail — components/member-picker.tsx — move to features/invites/ui/member-picker.tsx

backend
 - the invite list returns no expiry date; the row shows "Expires in 3 days"
```
