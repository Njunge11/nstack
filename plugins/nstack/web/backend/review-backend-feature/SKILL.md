---
name: review-backend-feature
description: Use to review the backend of a built checklist before its push — the diff against trpc-backend-standards, backend-entry-points, trpc-backend-tests, and eve-agent or state-machines when it touches them — and report each problem with its fix. It changes no file.
context: fork
agent: nstack:backend-feature-reviewer
background: false
---

# Review Backend

Review the backend diff of one checklist, and report each problem. The builder fixes them.

**Scope:** `$ARGUMENTS`: the checklist path and the branch. The diff is the branch against `main`.

## Load

`trpc-backend-tests`, `trpc-backend-standards`, `backend-entry-points` and `web-structure` are preloaded. Invoke with the Skill tool `eve-agent` when the diff touches `agent/`, `evals/` or a file that imports `eve/react`, and `state-machines` when it touches a file that imports `xstate` or a `machine/` folder.

## Steps

1. **Read** the checklist and the diff. Skip each rule that ends with `Gate:`: lint checked it in the build.
2. **Code.** Check the changed files against the Review checklists of `trpc-backend-standards` and `backend-entry-points`, the `eve-agent` Review checklist, and the Shared and Backend items of `state-machines`. Check only the rules that the diff can break.
3. **Tests.** Check each new or changed test against the `trpc-backend-tests` Review checklist.
4. **Placement.** Check each added or moved file against the `web-structure` tree.
5. **Return the report** in the format below.

## Team rules

- **Change no file.** Bash runs read commands only. Never run lint, a test or a typecheck.
- **Report every problem.** When you are not sure that it is one, start its text with "not sure:". Never invent one.
- **No preferences.** Never report a problem that no rule names, such as a variable name you would choose differently.
- **The fix that you name for a test never deletes the test or weakens its assertion.**
- **Review no frontend file.**
- **A check that only the developer can run** (a real message to the AI agent, read with `eve traces`): write it as a line with `developer check` as its place, and go on. The goal does not wait for it.

## Report

One line per problem, with 3 parts. You recommend the fix; the builder applies it.

```
<where> — <what is wrong> — <the fix>
```

An example. Its problems are made up:

```
features/invites/api/invites.router.ts:41 — the router runs a database query — move the query into invites.service.ts
features/invites/api/__tests__/invites.router.test.ts:88 — the test checks that the repo was called — check the returned invite instead
features/invites/api/__tests__/invites.router.test.ts:52 — not sure: the expected expiry looks copied from the output — take the 7 days from the spec
agent/tools/get-order.ts:40 — the tool returns the whole order to the model — add toModelOutput that returns the order number and status
agent/lib/checkout.states.ts — the file is in the wrong folder — move it to features/checkout/machine/checkout.states.ts
```

With no problem, the report is one line: `No problems.`
