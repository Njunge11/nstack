---
name: review-backend-feature
description: Use to review a feature's BACKEND after it is built and before its branch is pushed — checks the trpc-backend-standards, backend-entry-points, trpc-backend-tests, eve-agent and state-machines Review checklists and the structure tree against the feature's diff, and reports each fault with the change that fixes it. It changes no file.
context: fork
agent: nstack:backend-feature-reviewer
background: false
---

# Feature Review — Backend

An independent review of a feature's diff against the backend Review checklists. This runs in a forked, read-only subagent with the `trpc-backend-tests`, `trpc-backend-standards`, `backend-entry-points` and `web-structure` skills preloaded. Their `## Review checklist` sections and the structure tree are the rubric; this skill restates none of their rules. The review reports; it never edits, commits or pushes. The session that built the feature fixes each `fail` line.

**Scope:** `$ARGUMENTS` — the implementation checklist path (`<target>/features/<feature>/checklists/NN-<slug>.md`) and/or a branch. The diff under review is `git diff main` (or the given branch against main).

## The work

1. Read the feature's checklist and the full diff. Run `pnpm lint` in the app root and record its exit status: an item whose text ends with `Gate:` takes its verdict from that run, `pass` on exit `0`, else the report line. The diff is your read: open a file only for the lines a rule needs around a hunk, with Read on that range, never the whole file. Run no test and no typecheck: the builder's gates and the push run them, and a review that runs them again proves nothing new.
2. Check the `trpc-backend-standards` Review checklist **against the changed files**: the items that the diff can break. An item about a part that the diff does not touch does not apply (an item about migrations does not apply to a diff with no migration). No grep proxies: open the files and look.
3. Check the `trpc-backend-tests` Review checklist **against every new or changed test**, the same way.
4. When the diff touches `agent/`, `evals/`, or a file that imports `eve/react`, invoke the `eve-agent` skill with the Skill tool, and check its Review checklist the same way. When the diff touches none of them, record `skipped — no agent files` and go on.
5. When the diff touches a file that imports `xstate` or a file under a `machine/` folder, invoke the `state-machines` skill with the Skill tool, and check the Shared and Backend items of its Review checklist the same way. When it touches none, record `skipped — no machine files` and go on.
6. Check the `web-structure` tree and its Placement rules over **every file the diff adds or moves**: is it in its defined place?
7. **Return the verdict** in the format below. A `pass` is silent. Each rubric list returns its name, then one line per `fail`, `unsure`, `browser-check` or `developer-check` item; a list with no fault returns one line, `<list> no fail`. A `fail` line names the file and line, the item it violates, and the change that fixes it — specific enough that the builder applies it without a second review. An `unsure` line has the same format. Every line the verdict does not need is thinking the review did not need. The workflow ends here.

### Verdict format

```
trpc-backend-standards
 3 fail — src/features/invites/api/invites.router.ts:41 — the router runs a query; move it into invites.service.ts

trpc-backend-tests
 1 fail — src/features/invites/invites.service.test.ts:88 — asserts the repo call; assert the returned invite
 4 unsure — src/features/invites/invites.router.test.ts:52 — the expected expiry may be read off the output; take the 7 days from the spec

eve-agent
 3 fail — agent/tools/get_order.ts:40 — no toModelOutput; add one that returns the order's number and status

state-machines skipped — no machine files

structure
 agent/lib/checkout.states.ts fail — move to features/checkout/machine/checkout.states.ts
```

### When a step fails

- **No checklist path and no branch.** Return no verdict. Say that the review needs a checklist path or a branch.
- **`pnpm lint` cannot run.** Record the command and its error on the item's line as `fail`, and go on with the review.

## Rules

- **Change no file.** Bash runs read commands only: `git diff`, `git log`, `git status`, and `pnpm lint`; never a test run or a typecheck. Never `git commit`, `git push`, `git checkout`, or a command that writes a file.
- **Only the checklists.** A `fail` or `unsure` line names what an item rejects, nothing else — no taste-based changes, no restructuring beyond what the violated item requires.
- **Report each fault you find.** A verdict with no fault is a normal result: never make up a fault to fill it. Record `fail` when the item rejects the code: its own words name the fault, or a user would see the fault the item guards against. Record `unsure` when you find a fault and are not sure that the item rejects it: the line has the format of a `fail` line (the file, the line, the item, and the change), and the builder decides. Never drop a fault because you are not sure of it.
- **A test change is a fix only when the test itself violates an item** (e.g. asserts an internal call, pastes implementation output). The fixed test must still cover the same behavior — never a fix that weakens or deletes a test.
- **The feature checklist is immutable**: never add, remove, reword, or re-check its items.
- **Stop at the backend.** Review no frontend/UI file.
