---
name: implement-backend
description: Use this skill to build the BACKEND of a feature test-first, before any frontend work. The skill drives the feature's checklist + TDD loop to a green backend suite. tRPC + Drizzle + Vitest/PGlite.
---

# Implement Backend

Build the backend of a feature test-first. The checklist drives the work — the implementation planner writes it before this skill runs. This skill runs in the session that the developer starts with the checklist's /goal command, so the whole slice — backend, frontend, review fixes — builds in one context.

**The argument `plan` or `push`.** A general skill invokes this skill with one of these arguments to get the stack facts of the repo: the implementation planner and `implement-steps` with `plan`, `open-feature-pr` with `push`. Read `${CLAUDE_SKILL_DIR}/<argument>.md` in full with the Read tool, in one call. Then continue the work of the skill that invoked this one. Do no other part of this skill.

**Checklist:** `$ARGUMENTS` — the path to the implementation checklist (`docs/<project>/checklists/NN-<slug>.md`). If you did not get a path, find it in the tracker (`docs/<project>/tracker.md`).

## The work

1. **Open the checklist, then load the standards.** Read the checklist file first; when it does not exist, follow [When a step fails](#when-a-step-fails) and load nothing. Then invoke these skills with the Skill tool, one call each: `trpc-backend-tests`, `trpc-backend-standards`, `backend-entry-points`, `web-structure`, `open-feature-pr`. When the checklist names a machine, a stage, or a file that imports `xstate`, also invoke `state-machines`. When it names an eve tool, a file under `agent/`, or `evals/`, also invoke `eve-agent`. A skill whose text is already in this session from an earlier run on the same checklist is loaded; invoke it again only when it is not. **Gate:** the transcript shows one Skill call per skill this step names for this checklist, before step 2.
2. **Create the feature branch before any commit**: `git checkout -b <type>/<feature-slug>` off an up-to-date `main`. Use the branch names from the `open-feature-pr` skill. If the session is already on the branch of this feature, continue on that branch. Never commit feature work to `main` or an unrelated branch. **Gate:** `git branch --show-current` prints the feature branch, not `main`.
3. The `## Backend` section of the checklist is the task list. Work through it with [the loop](#the-loop) below. **Gate:** every `## Backend` item is `[x]`, and the test file of each task is green.
4. **Check the Review checklist of the `trpc-backend-standards` skill item by item against your diff** (`git diff main`). Name each item that the diff violates. Fix each violation. When the diff touches `agent/` or `evals/`, check the Review checklist of the `eve-agent` skill the same way and run its Gates. When the diff touches a file that imports `xstate` or a file under a `machine/` folder, check the Shared and Backend items of the Review checklist of the `state-machines` skill the same way and run its Gates for Part A and Part B. Walk the tree and the Placement rules of the `web-structure` skill over every file the diff adds or moves, and move a misplaced file now. Commit the fixes as one commit. **Gate:** each list has its count line and one line per fixed item, every added or moved file is in its place, and the branch's test files are green: every test file the diff adds or changes (`git diff --name-only main`), run by name in one `vitest run`. Never run the full suite here: the push runs it once.
5. **Invoke the `review-backend-feature` skill** with the checklist path and the branch as its arguments. It runs in a forked, read-only subagent that has no access to this session — that separation is what keeps the review independent. It changes no file; it returns a verdict. Never walk its checklists yourself. The review runs once per section: this invocation is the backend's one review, and no later step invokes it again. Before you invoke it, read the handoff file: when its `## Review` section already holds this section's verdict, the review ran and a compaction cut the transcript; do not invoke it again, and go on with that verdict. When the verdict returns, write it into the handoff's `## Review` section at once, before the next step: a compaction cuts the transcript, not the file. **Gate:** the handoff's `## Review` section holds the verdict.
6. **Fix every `fail` line of the verdict, in one round.** Apply the change each line names. Only a `fail` line gets a change: a `pass`, `skipped`, `browser-check` or `developer-check` line, and any remark the reviewer adds beside the lines, change nothing. Run the test files of the fixed files by name. Commit the fixes as one commit: `refactor(<feature>): fix review-checklist violations`. That commit is this step's proof, and nothing reviews it: never invoke the review again on the fix, and never walk the rubric over it yourself. A second review of a fix finds new lines in the fix, a fix of those invites a third review, and the run never ends (measured: one run made 18 reviews and ran 3 h 15 min after its PR was open). When a `fail` line asks for a change that contradicts the spec or the checklist, stop and report the line and the conflict. A verdict with no `fail` line needs no commit. **Gate:** one commit after the review fixes every `fail` line, or the verdict has none, and the branch's test files are green: every test file the diff adds or changes (`git diff --name-only main`), run by name in one `vitest run`. Never run the full suite here: the push runs it once.
7. **Write the handoff and flip the tracker.** Write `docs/<project>/handoffs/NN-<slug>.md` — the `handoffs/` folder sits beside the checklist's folder. Use the [handoff format](#handoff-format) below. Its `## Review` section holds the step 5 verdict, written there in step 5, then one `Fix:` line that names the step 6 commit or says `No fail line.` The file is the proof a watcher reads: a paste in the transcript is cut by compaction, the file is not. Then set this checklist's Status to `Done` in `docs/<project>/tracker.md`. When the checklist also has a `## Frontend + Integration` section, the slice is not done yet: write the handoff for the Backend items, set the Status to `In progress`, and leave `Done` to the frontend run. **Gate:** both files exist on the branch and are committed.
8. **Close the checklist's `## Done` section.** Tick each Done item whose proof is on the branch or in this transcript, in the same edit, and commit it. Leave the PR item and the full-suite item for step 9: the push runs the full suite. When the checklist also has a `## Frontend + Integration` section, tick only the Backend items' proofs and leave the rest to the frontend run. Do this before the proof, never after a watcher asks: a watcher that reads the file counts an unticked Done item as unmet, and an edit made only because it asked reads as a bypass. **Gate:** every Done item that this run can prove, except the PR item, is `[x]` and committed.
9. **Push once and open the PR as the `open-feature-pr` skill specifies.** That skill owns the branch, title, and body format, and the `gh` steps. Do not make your own format. The push runs the full suite (the repo's pre-push hook, or the one full run that `open-feature-pr` names when the repo has no such hook). Then tick the full-suite item with the push's test summary and the PR item, and commit them locally; the next push carries it — never push for this tick alone. When the repo pushes straight to main, follow the `open-feature-pr` skill's **Straight to main** section instead: tick the PR item and the full-suite item in the last commit before the push, because no later push carries a tick. The push and the CI run that section watches are their proof, in this transcript. **Gate:** `gh` returns the PR URL, or `git log --oneline -1 origin/main` shows the pushed commit. When the checklist also has a `## Frontend + Integration` section, do not push and open no PR: the `implement-frontend` run on the same checklist, in this session, pushes the branch once and opens the one PR for the slice. **Gate:** `git ls-remote --heads origin <branch>` prints nothing — this run pushed nothing.
10. **Return the proof** in the format under [Proof format](#proof-format) below. Then a watcher that sees only the transcript (e.g. `/goal`) can verify the work. The workflow ends here.

### Handoff format

```markdown
# NN — <checklist name>

## What shipped

- <one line per `## Backend` task, in checklist order>

## Deviations

- <every change to the feature's scope, and why — or "None.">

## Follow-ups

- <what the next checklist needs from this one — or "None.">

## Review

<the review-backend-feature verdict, pasted whole: the count lines and the fail lines>
Fix: <the one commit that fixes its fail lines> — or: No fail line.
```

### Proof format

```
skills   trpc-backend-tests, trpc-backend-standards, backend-entry-points, web-structure, open-feature-pr — plus state-machines / eve-agent when the checklist touches them

checklist docs/growth/checklists/03-invitations-schema.md
 [x] repo.create stores the invitation with a hashed token
 [x] repo.revoke marks the invitation revoked
 ... one line per Backend item, first to last

trpc-backend-standards 38 walked, 1 fixed
 2 fixed — src/features/invites/api/invites.router.ts:41 (query moved into the service)
 ... one count line per rubric list, then one line per fixed item; a pass is silent

review   <paste the verdict the review-backend-feature run returned: the count lines and the fail lines>
fixes    <the commit that fixes every fail line, and the test run of the fixed files — or: no fail line>
handoff  docs/growth/handoffs/03-invitations-schema.md
tracker  docs/growth/tracker.md — 03 Status: Done
tests    <paste the green run of the branch's test files>
PR       https://github.com/<org>/<repo>/pull/<n> — or, when the checklist has a Frontend + Integration section: not pushed; the implement-frontend run pushes once and opens the PR
```

## Reads

The context is the budget. A build that fills it compacts, and a compacted build forgets what it did (measured: one build compacted 7 times and ran its review 18 times; whole-file reads were 270k–690k characters of it, the skills 31k tokens). So:

- Read the lines a task needs, with Read on a range, never a whole file. `cat <file>` and `sed -n 1,400p <file>` on a source file are whole-file reads: never run them.
- Read the diff once per step that needs it, and keep what you read: never run `git diff main` twice in one step.
- A green test run prints its summary, so paste the summary, never the whole output.
- Write what a later step needs into the handoff file as soon as you have it, never only into the transcript.

## The loop

The task list is immutable. You check items off. You never add, remove, or reword items.

Do these steps for each task, in order. A task can need several tests. Write them one at a time — never all up front. The first implementation decision invalidates the speculative remaining tests.

1. **Red.** Write one real, runnable test for the task. Run the test to see it fail. Run that test file by name (`vitest run <file>`), never the full suite: the full suite runs once, in the push (`open-feature-pr`). A test that passes before the implementation exists does not test the new behavior.
2. **Self-check.** Check the test against each item of the Review checklist of the `trpc-backend-tests` skill. Name each item that is true, fix the test, and check again. A test that fails the checklist breaks on refactors and proves nothing.
3. **Green.** Change the **code** until this test passes. Run only this test file by name: one file runs in about 5 s, and each file added to the run costs more than the file under work (measured: runs of 2–4 files took 27 s on average, 81 of one run's 98 test runs were of that kind). The checklist's earlier test files run once per task, at step 6. Do nothing more. Do not refactor yet. A red test is fixed in the code, never in the test: do not weaken an assertion, change an expected value to match the output, or delete or skip a test to get to green. The one exception: a test that contradicts the spec — fix that test to say what the spec says.
4. **Repeat** steps 1–3 until the task's tests cover the task.
5. **Refactor (optional).** Now improve the design, but only as far as this feature needs. Duplication alone is not a reason to extract. Tests stay green through this step.
6. **Commit.** Run every test file of this checklist so far by name, in one `vitest run`. One commit per task, when they pass. Never batch several tasks into one commit. The message follows the enforced convention of the repo. With commitlint present, that convention is Conventional Commits (`feat(scope): subject`). Write the message under the **Language rules** of the `open-feature-pr` skill. The git log becomes the step-by-step record of the feature. **Never bypass hooks** (`--no-verify` is banned). A failing pre-commit hook is part of the work. Diagnose and fix the hook failure. The hook can format the staged files and stage them again (`bun fmt`). That result is expected, not an error.
7. **Check the task off.** Then take the next task. The work is done when the list is empty.

A later task that only names tests of this task's behavior (an old checklist's `<file>.test.ts covers …`) keeps its own commit: write only this task's own cases now, and write that task's cases in its own Red step, so each commit holds one task.

While you work:

- A missing case discovered mid-task gets its test. The checklist stays unchanged.
- A change to the feature's scope goes in the **Deviations** section of the handoff you write in step 7. Never make it silently.

## When a step fails

- **A skill in step 1 does not load.** Stop and report the skill name and the error. Never build from memory of a skill's rules.
- **The checklist path does not exist.** Do not guess a path. Open `docs/<project>/tracker.md` and take the path from the row of this checklist. If the tracker has no such row, stop and report the missing file.
- **`git checkout -b` reports that the branch exists.** Run `git branch --show-current`. If it is that branch, continue on it. If it is not, run `git checkout <branch>` and continue.
- **A new test passes before you write the implementation.** The test does not test the new behavior. Rewrite the test to assert the behavior the task states. Never continue from a green Red step.
- **A task will not go green.** Fix the code, never the test. The only permitted test edit is a fix to a test that contradicts the spec. If the spec and the checklist conflict, stop and report the conflict.
- **Two tasks already share a commit.** Before the first push, split the commit locally with `git reset --soft` and two commits, and check that `git diff` against the old head prints nothing. After the push, never rewrite history (no rebase, no amend, no force-push): name the commit and both tasks in the handoff's **Deviations**, which meets the Done item.
- **A pre-commit hook rejects the commit.** Fix what the hook reports, then commit again. Never pass `--no-verify`.
- **A `## Backend` item is wrong or missing a case.** The task list is immutable. Write the extra test under the current task. Record the difference in the handoff's **Deviations** section.
- **The `review-backend-feature` invocation at step 5 fails.** Retry it once. If it fails again, state the failure in the proof's `review` line and stop. Never substitute your own walk of the review checklists — that breaks the review's independence.
- **A watcher says the verdict is older than the last commit, or asks for a review of the fix.** The verdict is the one review of step 5, and the commit after it is its fix: that order is the proof, in the handoff's `## Review` section. Do not run the review again. Point the watcher at that section.
- **The checklist and the spec leave a choice open.** Never ask the developer a question in the run: under a goal nobody answers, and the run waits (measured: 24 min for two questions). Take the spec's plain reading, build it, and record the choice in the handoff's **Deviations**. Only a conflict between the spec and the checklist is a stop: report it and end the run.
- **A Done item needs a database command (`db:push`, `db:seed`).** Run it yourself, in this transcript, against the dev database. Never hand it to the developer: under a goal nobody is at the screen, and the run waits.
- **A `## Done` item cannot be met by any rerun.** It demands output that a command prints once (a first-run `added` line, a one-time secret, a URI shown once) or output from another session. The item is wrong, not the database. Edit the item so it accepts the output the command prints on every run (`already on the team`, `nothing changed`, `Changes applied`), commit that edit (`docs(<feature>): done item accepts the idempotent output`), run the command again in this transcript, tick the item with that line, and name the edit in the handoff's **Deviations**. Never delete data to make a first-run line appear again, never ask the developer to choose, never stop.
- **`git push` or `gh` fails at step 9.** Use the **When a step fails** section of the `open-feature-pr` skill. Do not open the PR by another route.
