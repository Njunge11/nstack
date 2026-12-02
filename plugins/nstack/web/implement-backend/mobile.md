# Implement Backend: the mobile path

Build the backend of a feature in the Cloudflare Worker of an Expo app, test-first. The checklist drives the work: the planner writes it before this skill runs. This skill runs in the session that the developer starts with the /goal command of the checklist. The backend, the screens and the corrections of the review are built in that one session.

**Checklist:** the **Argument** line of `SKILL.md`: the path of the checklist (`docs/<project>/checklists/NN-<slug>.md`). With no path, find it in the tracker (`docs/<project>/tracker.md`).

## The work
1. **Open the checklist, then load the skills.** Read the checklist file. Then load these skills with the Skill tool, one call each: `mobile-backend` and `mobile-tests`. Load `mobile-agent` when the checklist names a tool of the chat, a prompt or a chat card. Load `mobile-ci` when the checklist names a workflow, a hook or the turbo config. Load each skill that a `Setup` line of the Scope names. A skill whose text is in this session from an earlier run on the same checklist is loaded: do not load it again. When a loaded skill has a shared file that the project does not have, do its part "The shared files, before other work" now, and commit the result. **Gate:** the transcript shows one Skill call for each skill of this step, before step 2.
2. **Stay on the branch.** Make no branch. Commit on the branch that the session is on.
3. **Build the tasks.** The `## Backend` section of the checklist is the task list. Do **The loop** for each task. **Gate:** each `## Backend` item and each `Backend test:` line is `[x]`.
4. **Run the check, then walk the lists.** Run the check of `mobile-tests`, one command after the other: `bunx tsc --noEmit`, `bunx expo lint`, `bunx vitest run`. Then check each item of the `## Review checklist` of each skill of step 1 against your diff (`git diff origin/main`). Correct each item that is true. Commit the corrections as one commit. **Gate:** each list has its count line and one line for each corrected item, and each command of the check exits with 0.
5. **Write the handoff and set the tracker.** Write `docs/<project>/handoffs/NN-<slug>.md` in the **Handoff format**. The `handoffs/` folder is next to the folder of the checklist. Then set the Status of the checklist in `docs/<project>/tracker.md` to `Done`. When the checklist has a `## Frontend + Integration` section, set it to `In progress`. Commit the two files. **Gate:** the two files are committed.
6. **A checklist with a `## Frontend + Integration` section ends here.** Tick each `## Done` item that this run proved, commit, and do step 11. Start no review and no push: the `implement-frontend` run on the same checklist, in this session, starts the one review and the one push.
7. **Start the review.** First read the handoff: when its `## Review` section has a verdict, the review ran, and you do not start it again. Load `mobile-review` with the Skill tool, with the path of the checklist as its argument. It runs in a separate agent that has none of this session and changes no file. It returns a verdict. Never walk its parts yourself. Write the verdict whole into the `## Review` section of the handoff at once: a compaction cuts the transcript, not the file. **Gate:** the `## Review` section has the verdict.
8. **Correct each fault in one commit.** Apply the change that each fault line names. Only a fault line gets a change. Run the check. Commit: `fix(<feature>): the faults of the review`. Then write the `Fix:` line of the handoff. A verdict whose last line is `next: push` needs no commit: the `Fix:` line is `No fault.` The review runs one time for one checklist: never start a second review, and never walk the lists over the correction (measured: one run made 18 reviews and ran 3 h 15 min longer). When a fault line asks for a change that the spec or the checklist forbids, stop and report the line and the conflict. **Gate:** one commit after the review corrects each fault, or the verdict has none, and each command of the check exits with 0.
9. **Close the `## Done` section.** Tick each `## Done` item, and commit. Tick the item of the commit on `main` and the item of the CI run in this commit too: no later push carries a tick, and the push and its CI run are their proof in this transcript. Do this before the proof, never after a watcher asks.
10. **Push.** Load `open-feature-pr` with the Skill tool, and do its steps. **Gate:** `git log --oneline -1 origin/main` shows the pushed commit, and the CI run of that commit shows `success`.
11. **Return the proof** in the **Proof format**. A watcher that sees only the transcript verifies the work from it.

### Handoff format
```markdown
# NN — <checklist name>
## What shipped
- <one line for each `## Backend` task, in the order of the checklist>
## Deviations
- <each change of the scope of the feature, and why — or "None.">
## Follow-ups
- <what the next checklist needs from this one — or "None.">
## Review
<the verdict of mobile-review, whole>
Fix: <the one commit that corrects its faults> — or: No fault.
```

### Proof format
```
skills    mobile-backend, mobile-tests — and mobile-agent, mobile-ci when step 1 loaded them
checklist docs/<project>/checklists/NN-<slug>.md
 [x] <one line for each `## Backend` item and each `Backend test:` line, first to last>
lists     mobile-backend: 16 items, 1 corrected — src/features/todos/api/todos.service.ts:76 (item 7)
check     bunx tsc --noEmit: 0, bunx expo lint: 0, bunx vitest run: 0, with the summary line of the tests
review    <the verdict of mobile-review, whole> — or: the implement-frontend run starts the review
fix       <the commit that corrects each fault> — or: No fault.
handoff   docs/<project>/handoffs/NN-<slug>.md
tracker   docs/<project>/tracker.md — NN Status: Done
push      <the line of `git log --oneline -1 origin/main`, the run id and `success`> — or: not pushed, the implement-frontend run pushes
```

## Reads
The context is the budget. A build that fills it compacts, and a compacted build forgets what it did (measured: one build compacted 7 times and ran its review 18 times).
- Read the lines that a task needs, with the Read tool on a range. Never read a whole source file: no `cat <file>`.
- Read the diff one time for each step that needs it: never run `git diff origin/main` two times in one step.
- A test run that passes prints its summary: paste the summary, never the whole output.
- Write what a later step needs into the handoff as soon as you have it, never only into the transcript.

## The loop
The task list never changes: tick an item, never add, remove or reword one. Do these steps for each task, in order. Write the tests one at a time, never all first.
1. **Red.** Take one `Backend test:` line of `## The test lines` that states a behavior of this task. Write it as one `it.effect` in `src/features/<feature>/api/<feature>.routes.test.ts`. The name of the test states the behavior of the line. Run `bunx vitest run`, and see the test fail. A test that passes before the code exists does not test the new behavior: write it again.
2. **Self-check.** Check the test against each item of the `## Review checklist` of `mobile-tests`. Correct the test for each item that is true.
3. **Green.** Change the code until `bunx vitest run` exits with 0. A red test is corrected in the code, never in the test. The one exception is a test that contradicts the spec.
4. **Repeat** the steps 1 to 3 for each other test line of this task. Tick each line when its test passes.
5. **Commit.** One commit for each task. Never two tasks in one commit. The hook of a commit runs the lint and the type check. A hook that fails names the fault: correct the fault, then run the same git command again. Never skip a hook: no `--no-verify`, no `LEFTHOOK=0`.
6. **Tick the task.** Then take the next task.
```sh
# ❌ no type, and an attribution line
git commit -m "Added the due date" -m "Co-Authored-By: Claude"
# ✅ Conventional Commits, with the type of the Scope of the checklist
git commit -m "feat(todos): a todo has a due date"
```
```ts
// ❌ green by a change of the test: a skip, or the expected value changed to the output
  it.effect.skip("POST /todos answers 400 for an empty title and stores nothing", () =>
// ✅ the test stays, and the code changes
  it.effect("POST /todos answers 400 for an empty title and stores nothing", () =>
```
- A task with no `Backend test:` line (a tool of the chat, a prompt) has no Red step: nothing of the agent has a test. Build it, then run `bunx tsc --noEmit` and `bunx expo lint`.
- A case that you find in the middle of a task gets its test. The checklist does not change. The Deviations of the handoff name the case.

## When a step fails
- **A skill of step 1 does not load.** Stop and report the name of the skill and the error. Never build from memory of a skill.
- **The path of the checklist names no file.** Do not guess a path. Take the path from the row of the checklist in `docs/<project>/tracker.md`. With no such row, stop and report the missing file.
- **Two tasks share a commit.** Before the push, split the commit with `git reset --soft` and two commits. After the push, never change the history: the Deviations of the handoff name the commit and the two tasks.
- **The review returns no verdict.** Start it one more time. When it fails again, write the failure into the `review` line of the proof and stop. Never walk its parts in its place.
- **The verdict starts with `The review did not start.`** The review did not run. Do what the message says, then start the review again.
- **A watcher says that the verdict is older than the last commit, or asks for a review of the correction.** The verdict is the one review of step 7, and the commit after it is its correction. Do not start the review again. Show the watcher the `## Review` section of the handoff.
- **The checklist and the spec leave a choice open.** Never ask the developer a question in the run: under a goal nobody answers, and the run waits (measured: 24 min for two questions). Take the plain reading of the spec, build it, and record the choice in the Deviations of the handoff. Only a conflict between the spec and the checklist is a stop: report it and end the run.
- **A step of the push fails.** Use **When a step fails** of `open-feature-pr`.
