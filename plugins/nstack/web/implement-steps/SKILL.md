---
name: implement-steps
description: Use this skill to execute a STEP implementation checklist — work that only changes the code's structure, not what the software does. The skill drives the checklist's steps to green standing checks at baseline counts and an open PR. Backend and frontend step checklists both run here; the checklist's Domain picks the rubric.
---

# Implement Steps

Execute a step implementation checklist. The checklist drives the work — the implementation planner writes it before this skill runs. This skill runs in the session that the developer starts with the checklist's /goal command.

**Checklist:** `$ARGUMENTS` — the path to the implementation checklist (`docs/<project>/checklists/NN-<slug>.md`). If you did not get a path, find it in the tracker (`docs/<project>/tracker.md`).

**The governing rubric:** the checklist's `## Scope` names its Domain. `Domain: backend` → the `trpc-backend-standards` skill's Review checklist; `Domain: frontend` → the `frontend-standards` skill's `## Rules`. A checklist with no Domain line is backend. The domain also picks the review skill at step 6.

## The work

1. **Open the checklist, then load the standards.** Read the checklist's `## Scope`; when the file does not exist, follow [When a step fails](#when-a-step-fails) and load nothing. Invoke these skills with the Skill tool, one call each: `web-structure` and `open-feature-pr`; for `Domain: backend`, `trpc-backend-standards` and `backend-entry-points`; for `Domain: frontend`, `frontend-standards`, then the recipe skill of every catalog row that matches the files the steps touch. When the steps touch a file that imports `xstate` or a file under a `machine/` folder, also invoke `state-machines`. **Gate:** the transcript shows one Skill call per skill this step names for this checklist, before step 2.
2. **Create the branch before any commit.** The checklist's `## Scope` section names it (`<type>/<slug>`). Create it off an up-to-date `main`. If the session is already on that branch, continue on it. Never commit to `main` or an unrelated branch. **Gate:** `git branch --show-current` prints the checklist's branch.
3. **Record the baseline.** Run the standing checks (the `test`/`test:run` and `typecheck` scripts) of the affected packages on the fresh branch. For `Domain: frontend`, the flows of the affected app are a standing check too (`APP=<app> pnpm flows`): no component test exists, so the flows prove that the screens still work. Record each command, its final summary counts, and its exit status. The `## Done` items compare against these counts. **Gate:** the baseline runs and their counts are in the transcript.
4. **Execute the `## Steps` section in order**, one step at a time. Each step is a mechanical rule — do exactly what it names, nothing more. The step list is immutable: never add, remove, or reword a step. The rules of the governing rubric govern every edit. Commit each step that changes files as one commit, message under the **Language rules** of the `open-feature-pr` skill. **Never bypass hooks** (`--no-verify` is banned); a failing hook is part of the work. **Gate:** every step is executed, in order.
5. **Walk the governing rubric item by item against your diff** (`git diff main`) — backend: the `trpc-backend-standards` Review checklist; frontend: the `frontend-standards` `## Rules` and the Verify list of every recipe step 1 loaded. When the diff touches a file that imports `xstate` or a file under a `machine/` folder, walk the Shared items and the domain's items of the `state-machines` Review checklist the same way and run its Gates. Walk the tree and the Placement rules of the `web-structure` skill over every file the diff adds or moves, and move a misplaced file now. Name each item that the diff violates. Fix each violation. Commit the fixes as one commit. **Gate:** the rubric has its count line and one line per fixed item, every added or moved file is in its place, and the standing checks are green at the baseline counts.
6. **Invoke the domain's review skill** — backend: `review-backend-feature`; frontend: `review-frontend-feature` — with the checklist path and the branch as its arguments. It runs in a forked, read-only subagent that has no access to this session — that separation is what keeps the review independent. It changes no file; it returns a verdict. Never walk its checklists yourself. A diff with no test changes passes the test-skill items trivially; that is expected. The review runs once per checklist: this invocation is its one review, and no later step invokes it again. When the verdict returns, write it into the proof's `review` line at once. **Gate:** the invocation returns the verdict.
7. **Fix every `fail` line of the verdict, in one round.** Apply the change each line names, then run the standing checks. Only a `fail` line gets a change: a `pass` or `skipped` line, and any remark the reviewer adds beside the lines, change nothing. Commit the fixes as one commit: `refactor(<slug>): fix review-checklist violations`. That commit is this step's proof, and nothing reviews it: never invoke the review again on the fix, and never walk the rubric over it yourself. A second review of a fix finds new lines in the fix, a fix of those invites a third review, and the run never ends (measured: one run made 18 reviews and ran 3 h 15 min after its PR was open). When a `fail` line asks for a change that contradicts a step or the rubric, stop and report the line and the conflict. A verdict with no `fail` line needs no commit. **Gate:** one commit after the review fixes every `fail` line, or the verdict has none, and the standing checks are green at the baseline counts.
8. **Prove the `## Done` items.** For each item except the PR item: run its command, paste the command with its final summary output and its exit status, and tick the box. Then set this checklist's Status to `Done` in `docs/<project>/tracker.md`. Commit the checklist and the tracker. **Gate:** every non-PR box is `[x]`, with its proof in the transcript.
9. **Push once and open the PR as the `open-feature-pr` skill specifies.** That skill owns the branch, title, and body format, and the `gh` steps. Then tick the PR box with the URL and commit it locally; the next push carries it — never push for this tick alone. When the repo pushes straight to main, follow the `open-feature-pr` skill's **Straight to main** section instead: tick the PR box in the last commit before the push, because no later push carries a tick. The push and the CI run that section watches are its proof, in this transcript. **Gate:** `gh` returns the PR URL, or `git log --oneline -1 origin/main` shows the pushed commit, and every `## Done` box is `[x]`.
10. **Return the proof** in the format under [Proof format](#proof-format) below. Then a watcher that sees only the transcript (e.g. `/goal`) can verify the work. The workflow ends here.

### Proof format

```
skills   web-structure, open-feature-pr, <the Domain's standards and recipes>

checklist docs/growth/checklists/07-extract-email-package.md
 steps 1–N executed in order, one line per step

<governing rubric — trpc-backend-standards, or frontend-standards Rules> 38 walked, 1 fixed
 2 fixed — packages/email/src/send.ts:12 (row type derived from the schema)
 ... one count line, then one line per fixed item; a pass is silent

review   <paste the verdict the domain's review run returned: the count lines and the fail lines>
fixes    <the commit that fixes every fail line, and the standing checks after it — or: no fail line>

done
 [x] pnpm --filter @repo/email test:run — 41 passed, EXIT=0 (baseline 41)
 ... one line per Done item, first to last

tracker  docs/growth/tracker.md — 07 Status: Done
PR       https://github.com/<org>/<repo>/pull/<n>
```

## Reads

The context is the budget. A build that fills it compacts, and a compacted build forgets what it did (measured: one build compacted 7 times and ran its review 18 times; whole-file reads were 270k–690k characters of it, the skills 31k tokens). So:

- Read the lines a task needs, with Read on a range, never a whole file. `cat <file>` and `sed -n 1,400p <file>` on a source file are whole-file reads: never run them.
- Read the diff once per step that needs it, and keep what you read: never run `git diff main` twice in one step.
- A green test run prints its summary, so paste the summary, never the whole output.
- Write what a later step needs into the handoff file as soon as you have it, never only into the transcript.

## When a step fails

- **A skill in step 1 does not load.** Stop and report the skill name and the error. Never build from memory of a skill's rules.
- **The checklist path does not exist.** Do not guess a path. Open `docs/<project>/tracker.md` and take the path from the row of this checklist. If the tracker has no such row, stop and report the missing file.
- **The branch already exists.** Run `git branch --show-current`. If it is that branch, continue on it. If it is not, run `git checkout <branch>` and continue.
- **A baseline check is red on the fresh branch.** The failure exists on `main` and is not yours to fix here. Stop and report the red check with its output.
- **A standing check goes red after an edit.** The edit changed behavior. Fix the code until the check is green at the baseline counts. Never edit a test to get to green — a step lane changes structure only. The one exception: a test that names a moved path or import; update that reference, keep the assertions unchanged.
- **A step conflicts with a rule of the governing rubric.** Stop and report the conflict. Never execute the step, and never reword it.
- **A pre-commit hook rejects the commit.** Fix what the hook reports, then commit again. Never pass `--no-verify`.
- **The review invocation at step 6 fails.** Retry it once. If it fails again, state the failure in the proof's `review` line and stop. Never substitute your own walk of the review checklists — that breaks the review's independence.
- **A watcher says the verdict is older than the last commit, or asks for a review of the fix.** The verdict is the one review of step 6, and the commit after it is its fix: that order is the proof, in the proof's `review` and `fixes` lines. Do not run the review again. Point the watcher at those lines.
- **A step leaves a choice open.** Never ask the developer a question in the run: under a goal nobody answers, and the run waits (measured: 24 min for two questions). Take the step's plain reading, do it, and record the choice in the proof. Only a conflict between a step and the rubric is a stop: report it and end the run.
- **A Done item needs a command that touches the dev database or needs a key.** Run it yourself, in this transcript. Never hand it to the developer: under a goal nobody is at the screen, and the run waits.
- **A `## Done` item cannot be met by any rerun.** It demands output that a command prints once or output from another session. The item is wrong. Edit it so it accepts the output the command prints on every run, commit that edit, run the command again in this transcript, tick the item with that line, and record the edit in the proof. Never ask the developer to choose, never stop.
- **`git push` or `gh` fails at step 9.** Use the **When a step fails** section of the `open-feature-pr` skill. Do not open the PR by another route.
