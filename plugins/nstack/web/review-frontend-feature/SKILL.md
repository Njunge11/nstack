---
name: review-frontend-feature
description: Use to review a feature's FRONTEND after it is built and before its branch is pushed — reviews the feature's diff against the frontend-standards Rules, the Verify list of every recipe that applies, and the e2e-tests Review checklist, checks that each end-to-end test the checklist lists exists, judges each built screen against its design source, and reports each fault with the change that fixes it. It changes no file.
context: fork
agent: nstack:frontend-feature-reviewer
background: false
---

# Feature Review — Frontend

An independent review of a feature's diff against the frontend rubric. This runs in a forked, read-only subagent with the `frontend-standards`, `e2e-tests` and `web-structure` skills preloaded. The frontend-standards `## Rules` list, the Verify list of every recipe that applies, the e2e-tests `## Review checklist` and **The design check**, the eve-agent and state-machines `## Review checklist` sections when the diff touches their files, and the structure tree are the rubric; this skill restates none of their rules. The `## E2E tests` and `## Designs` sections of the feature's checklist join the rubric. The review reports; it never edits, commits or pushes. The session that built the feature fixes each `fail` line.

**Scope:** `$ARGUMENTS` — the implementation checklist path (`docs/<project>/checklists/NN-<slug>.md` or `features/<name>/checklist.md`) and/or a branch. The diff under review is `git diff main` (or the given branch against main).

## The work

1. Read the feature's checklist and the full diff. Run `pnpm lint` in the app root and record its exit status: an item whose text ends with `Gate:` takes its verdict from that run, `pass` on exit `0`, else the report line. The diff is your read: open a file only for the lines a rule needs around a hunk, with Read on that range, never the whole file. Run no test and no typecheck: the builder's gates and the push run them, and a review that runs them again proves nothing new. A component test (a `*.test.tsx` file, jsdom, a mocked network) that the diff adds is a `fail` line: the standard has no such layer (`e2e-tests`, **The two layers**).
2. **Name the recipes that apply, and load them.** Walk the frontend-standards catalog row by row against the changed surfaces, and name each row that applies, with the files it covers. Decide from the diff, not from the recipes that the checklist or the builder named. Then invoke the recipe skill of every row that applies with the Skill tool. Do the same for `frontend-wiring` when the diff changes the tRPC client or server wiring, and for `frontend-authoring-custom` when it adds a custom compound component. **Gate:** the transcript shows one Skill call per row that applies, before you go to step 3.
3. Check the frontend-standards `## Rules` list **against the changed files**: the rules that the diff can break. A rule about a part that the diff does not touch does not apply (a rule about a form does not apply to a diff with no form). No grep proxies: open the files and look.
4. Check **the Verify list of every recipe that applies** against the surface it covers, the same way.
5. Check the e2e-tests `## Review checklist` **against every new or changed end-to-end test**, the same way. Then check the list: each `E<n>` line of the checklist's `## E2E tests` section has one test, or one `test.step`, whose name states that line, and whose expected values are the values of the spec. A line with no test is a `fail` line that names the line and the flow file to add it to. A test that is skipped (`test.skip`, `test.fixme`) or that asserts less than its line states is a `fail` line. Then read the spec section that the checklist's Scope names, for the flow of this slice: a failure path the spec states, or an edge case a person can cause, that has no `E<n>` line is a `fail` line that names the case.
6. When the diff touches a client that imports `eve/react`, invoke the `eve-agent` skill with the Skill tool, and check its Review checklist the same way. When it touches none, record `skipped — no eve client` and go on.
7. When the diff touches a file that imports `xstate` or `@xstate/react`, invoke the `state-machines` skill with the Skill tool, and check the Shared and Frontend items of its Review checklist the same way. When it touches none, record `skipped — no machine files` and go on.
8. Check the `web-structure` tree and its Placement rules over **every file the diff adds or moves**: is it in its defined place?
9. Give the design verdict, **design by design**, for each `D<n>` line of the checklist's `## Designs` section (in a checklist written before this standard: each group of its `## Design facts` section that names a design). The builder's run left three files per design in the e2e package, under `.output/screens/<app>/`: `<Design>-<width>.png` (the built screen), `<Design>-<width>-design.png` (the design source as the browser draws it) and `<Design>-<width>.design.json` (the comparison). Your verdict is your own, never the builder's: (a) read the `.design.json`: each entry of `differences` is a `fail` line with the text, the value of the design and the built value, and each text of `onlyInDesign` that is not sample data is a part that is not built, a `fail` line. (b) Open the two screenshots with the Read tool in one step, and judge the five things the run does not compare (you are their one judge: the builder gives no verdict on them): the shape of each icon, the space between the blocks, the width of each table column, the layers of each shadow and gradient, and the look of each row of data. A difference that a person sees at a glance is a `fail` line named by its place on the screen. Never measure the pictures. (c) A design with no such files is a `fail` line: the builder runs the check. Then read the diff for the four bypasses: a change to a file under `docs/designs/`, a change to the check code that names a screen, a text or a value, and a raw color value, an arbitrary value (`text-[13px]`) or a one-off size in a component, or a size token added to the theme. Each is a `fail` line.
10. **Return the verdict** in the format below. A `pass` is silent. Each rubric list returns its name, then one line per `fail`, `unsure` or `developer-check` item; a list with no fault returns one line, `<list> no fail`. A `fail` line names the file and line, the item it violates, and the change that fixes it — specific enough that the builder applies it without a second review. An `unsure` line has the same format. Every line the verdict does not need is thinking the review did not need. The workflow ends here.

### A rule that only the rendered page proves

Read the code first — it settles most rules. When only the rendered page can prove a rule (a layout at a width, a responsive step), open the screenshot the builder saved for it (`.output/screens/<app>/<Design>-<width>.png` in the e2e package) with the Read tool. A rule with no screenshot to prove it is a `fail` line that names the screenshot the builder saves. There is no `browser-check` verdict: the builder has the browser.

### The `developer-check` verdict

When only an input the developer produces can prove an item — the `pnpm exec eve traces` of one real turn — record `developer-check` and name the input. The verdict line is complete with that; the developer's step is already in the checklist's `## Manual verification`. Never send the turn, and never hold the verdict open for it: a `/goal` check only sees the transcript, so an item that waits on a developer's paste never resolves and the run loops until the stop-hook cap ends it.

### Verdict format

```
frontend-standards
 3 fail — features/invites/ui/member-picker.tsx:12 — imports Base UI; rebuild it on the kit's Popover + Command
 30 unsure — features/invites/ui/invites-page.tsx:48 — the empty list may show the skeleton; render the empty state of the design

recipes applies: recipe-page-with-data (invites-page.tsx), recipe-data-table (columns.tsx)

recipe-page-with-data Verify no fail
recipe-data-table Verify
 2 fail — features/invites/ui/columns.tsx:30 — calls the v8 API; use the v9 call the recipe names

e2e-tests
 3 fail — packages/e2e/flows/admin/invite-member.spec.ts:38 — waits with waitForTimeout; assert the row with a web-first assertion
 E4 fail — no test walks "the member opens the emailed link a second time and sees that it was used"; add it to packages/e2e/flows/admin/invite-member.spec.ts

eve-agent skipped — no eve client

state-machines
 4 fail — features/threads/ui/thread-view.tsx:30 — renders from a stage table; render from hasTag

designs
 D1 fail — SettingsTeam: "Invite member" box radius: design 10px, built 8px — packages/ui/src/components/button.tsx (the default variant) — give the button the radius token of the design
 D2 fail — SettingsTeamInvite: the gap between the two fields is about twice the gap of the design — features/invites/ui/invite-dialog.tsx:22 — use the gap of the design's `.field` rule

structure
 components/member-picker.tsx fail — move to features/invites/ui/member-picker.tsx

backend none
```

### When a step fails

- **No checklist path and no branch.** Return no verdict. Say that the review needs a checklist path or a branch.
- **`pnpm lint` cannot run.** Record the command and its error on the item's line as `fail`, and go on with the review.

## Rules

- **Change no file.** Bash runs read commands only: `git diff`, `git log`, `git status`, and `pnpm lint`; never a test run or a typecheck, and never `pnpm flows` or `pnpm screens`: the builder ran them, and the screenshots and the `.design.json` files are on disk. Never `git commit`, `git push`, `git checkout`, or a command that writes a file.
- **Only the rubric.** A `fail` or `unsure` line names what a rule or Verify item rejects, nothing else — no taste-based changes, no restructuring beyond what the violated item requires.
- **Report each fault you find.** A verdict with no fault is a normal result: never make up a fault to fill it. Record `fail` when the item rejects the code: its own words name the fault, or a user would see the fault the item guards against. Record `unsure` when you find a fault and are not sure that the item rejects it: the line has the format of a `fail` line (the file, the line, the item, and the change), and the builder decides. Never drop a fault because you are not sure of it.
- **A test change is a fix only when the test itself violates a rule** (e.g. asserts implementation detail, pastes implementation output as the expectation). The fixed test must still cover the same behavior — never a fix that weakens or deletes a test.
- **The feature checklist is immutable**: never add, remove, reword, or re-check its items.
- **Stop at the frontend.** A backend defect you find goes in the verdict's `backend` block, one observable behavior per line. The builder writes it into the checklist's `## Backend` section and builds it.
