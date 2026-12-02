# Implement Frontend: the mobile path

Build the screens of a feature of an Expo app. The checklist drives the work: build each behavior, write and run the flows, then make each screen look like its picture. This skill runs in the session that the developer starts with the /goal command of the checklist. It is the same session that ran `implement-backend` on the `## Backend` section, when the checklist has one. A screen gets no test of its own: a flow proves it.

**Checklist:** the **Argument** line of `SKILL.md`: the path of the checklist (`docs/<project>/checklists/NN-<slug>.md`). With no path, find it in the tracker (`docs/<project>/tracker.md`).

## The work
1. **Open the checklist, then load the skills.** Read the checklist file. Then load these skills with the Skill tool, one call each: `mobile-ui` and `mobile-tests`. Load `mobile-agent` when the checklist names a tool of the chat, a prompt or a chat card. Load `mobile-ci` when the checklist names a workflow, a hook or the turbo config. Load each skill that a `Setup` line of the Scope names. A skill whose text is in this session from an earlier run on the same checklist is loaded: do not load it again. When a loaded skill has a shared file that the project does not have, do its part "The shared files, before other work" now, and commit the result. **Gate:** the transcript shows one Skill call for each skill of this step, before step 2.
2. **Stay on the branch.** Make no branch. Commit on the branch that the session is on: it has the commits of the `implement-backend` run.
3. **Read each design.** The `## Designs` section names the picture of each screen. Open each picture with the Read tool, and read its source file: `<Screen>.dc.html` in the same folder. Take each exact value (a size, a color, a text) from the source file. Take the whole screen (the layout, the order of the elements) from the picture. **Gate:** your output names each picture that you opened, or it says that the checklist has no `## Designs` section.
4. **Build the tasks.** The `## Frontend + Integration` section of the checklist is the task list. Do **The loop** for each `F<n>` task. A value that a screen needs and that no route returns is a backend gap: do **Backend gaps**. **Gate:** each `F<n>` item is `[x]`, and `bunx tsc --noEmit` and `bunx expo lint` exit with 0.
5. **Write the flows.** Each `Flow:` line of `## The test lines` gets one flow: one `.yaml` file in `src/features/<feature>/e2e/`. The comment in the first line of the flow states the behavior of the line. Each expected text comes from the spec, never from what the screen shows now. The flow that opens the screen of a `D<n>` line has `takeScreenshot: <Screen>` after the step that opens the screen. Check each flow against each item of the `## Review checklist` of `mobile-tests`, and correct the flow for each item that is true.
6. **Run the flows.** Run `bun test/e2e-build.ts`, then `bun test/e2e.ts`. A flow that fails is a fault that a person meets in the app: correct the app, run `bun test/e2e-build.ts`, and run that flow alone with `bun test/e2e.ts <flow file>`. Tick each `Flow:` line when its flow passes. Commit the flows as one commit: `test(<feature>): the flows`. **Gate:** `bun test/e2e.ts` exits with 0, and each `Flow:` line is `[x]`.
7. **Do the design check.** For each `D<n>` line, find the screenshot of the newest run: `find .e2e -path '*/takeScreenshot/<Screen>.png' | sort | tail -1`. Open the picture and the screenshot with the Read tool, the two in one step. Correct each difference that a person can see: a text, an element, an order, a spacing, a color. A native control (a header, a tab bar, a picker) keeps its native look. After a correction, run `bun test/e2e-build.ts` and the flow of that screen again. Repeat until no difference is left. Commit the corrections as one commit: `fix(<feature>): the screens look like their designs`. **Gate:** each `D<n>` item has its verdict: the path of its screenshot, and `no difference` or each corrected difference with file:line.
8. **Run the check, then walk the lists.** Run the check of `mobile-tests`, one command after the other: `bunx tsc --noEmit`, `bunx expo lint`, `bunx vitest run`. Then check each item of the `## Review checklist` of each skill of step 1 against your diff (`git diff origin/main`). Correct each item that is true. Commit the corrections as one commit. **Gate:** each list has its count line and one line for each corrected item, and each command of the check exits with 0.
9. **Write the handoff and set the tracker.** Write `docs/<project>/handoffs/NN-<slug>.md` in the **Handoff format**. The `handoffs/` folder is next to the folder of the checklist. When the `implement-backend` run wrote that file, add your lines to its sections: never write a second file. Then set the Status of the checklist in `docs/<project>/tracker.md` to `Done`. Commit the two files. **Gate:** the two files are committed.
10. **Start the review.** First read the handoff: when its `## Review` section has a verdict, the review ran, and you do not start it again. Load `mobile-review` with the Skill tool, with the path of the checklist as its argument. It runs in a separate agent that has none of this session and changes no file. It returns a verdict. Never walk its parts yourself. Write the verdict whole into the `## Review` section of the handoff at once: a compaction cuts the transcript, not the file. **Gate:** the `## Review` section has the verdict.
11. **Correct each fault in one commit.** Apply the change that each fault line names. Only a fault line gets a change. A fault line of a test line with no test gets its test. Run the check. When the correction changes a flow, or a screen that a flow uses, run `bun test/e2e-build.ts`, then `bun test/e2e.ts`. Commit: `fix(<feature>): the faults of the review`. Then write the `Fix:` line of the handoff. A verdict whose last line is `next: push` needs no commit: the `Fix:` line is `No fault.` The review runs one time for one checklist: never start a second review, and never walk the lists over the correction (measured: one run made 18 reviews and ran 3 h 15 min longer). When a fault line asks for a change that the spec or the checklist forbids, stop and report the line and the conflict. **Gate:** one commit after the review corrects each fault, or the verdict has none, and each command of this step exits with 0.
12. **Close the `## Done` section.** Tick each `## Done` item, and commit. Tick the item of the commit on `main` and the item of the CI run in this commit too: no later push carries a tick, and the push and its CI run are their proof in this transcript. Do this before the proof, never after a watcher asks.
13. **Push.** Load `open-feature-pr` with the Skill tool, and do its steps. This is the one push of the slice. **Gate:** `git log --oneline -1 origin/main` shows the pushed commit, and the CI run of that commit shows `success`.
14. **Return the proof** in the **Proof format**. The proof and your last message name each `Flow:` line: a count of tests is never the statement that a feature works.

### Handoff format
```markdown
# NN — <checklist name>
## What shipped
- <one line for each `F<n>` item and each `Flow:` line, in the order of the checklist>
## Deviations
- <each change of the scope of the feature, and each screen, state or text that the spec leaves open — or "None.">
## Follow-ups
- <what the next checklist needs from this one — or "None.">
## Review
<the verdict of mobile-review, whole>
Fix: <the one commit that corrects its faults> — or: No fault.
```

### Proof format
```
skills    mobile-ui, mobile-tests — and mobile-agent, mobile-ci when step 1 loaded them
checklist docs/<project>/checklists/NN-<slug>.md
 [x] <one line for each `F<n>` item and each `Flow:` line, first to last>
flows     bun test/e2e.ts: 0 — one line for each `Flow:` line that fails or has no flow: its text and the cause
designs   D1 Todos — .e2e/<run>/<flow>/takeScreenshot/Todos.png — no difference
lists     mobile-ui: 11 items, 1 corrected — src/features/todos/ui/todos.queries.ts:31 (item 4)
check     bunx tsc --noEmit: 0, bunx expo lint: 0, bunx vitest run: 0
review    <the verdict of mobile-review, whole>
fix       <the commit that corrects each fault> — or: No fault.
handoff   docs/<project>/handoffs/NN-<slug>.md
tracker   docs/<project>/tracker.md — NN Status: Done
push      <the line of `git log --oneline -1 origin/main`, the run id and `success`>
```

## Reads
The context is the budget. A build that fills it compacts, and a compacted build forgets what it did (measured: one build compacted 7 times and ran its review 18 times).
- Read the lines that a task needs, with the Read tool on a range. Never read a whole source file: no `cat <file>`.
- Read the diff one time for each step that needs it: never run `git diff origin/main` two times in one step.
- A run that passes prints its summary: paste the summary, never the whole output.
- Write what a later step needs into the handoff as soon as you have it, never only into the transcript.

## The loop
The task list never changes: tick an item, never add, remove or reword one. Do these steps for each `F<n>` task, in order.
1. **Build.** Build the behavior that the task states, from the source file and the picture of its screen. Build no more than the task. Write no test here: a `Flow:` line proves the behavior, and step 5 writes its flow.
2. **Check.** Run `bunx tsc --noEmit` and `bunx expo lint`. Correct each finding in the code.
3. **Commit, then tick the task.** One commit for each task. Never two tasks in one commit. The hook of a commit runs the lint and the type check. A hook that fails names the fault: correct the fault, then run the same git command again. Never skip a hook: no `--no-verify`, no `LEFTHOOK=0`. Then take the next task.
```sh
# ❌ no type, and an attribution line
git commit -m "Added the due date" -m "Co-Authored-By: Claude"
# ✅ Conventional Commits, with the type of the Scope of the checklist
git commit -m "feat(todos): a todo has a due date"
```
- A case that you find in the middle of a task gets a flow in step 5. The checklist does not change. The Deviations of the handoff name the case.

## Backend gaps
A backend gap is a value that a screen needs and that no route returns, or a fault of the backend that you find. Never write around it in the app: no value that the app makes up in the place of the backend.
1. Write the missing behavior as new items in the `## Backend` section of the checklist, one behavior for each line, and its `Backend test:` lines in `## The test lines`.
2. Load `implement-backend` with the Skill tool in this session, on the same checklist. It builds the items that are not ticked, and it starts no review and no push. Then use the real route in the screen, and go back to the step that you left. The Deviations of the handoff name the items and their commits.

## When a step fails
- **A skill of step 1 does not load.** Stop and report the name of the skill and the error. Never build from memory of a skill.
- **The path of the checklist names no file.** Do not guess a path. Take the path from the row of the checklist in `docs/<project>/tracker.md`. With no such row, stop and report the missing file.
- **The checklist has a `## Frontend + Integration` section and no `Flow:` line.** Stop with this message: `The checklist <path> has no "Flow:" line under "## The test lines". Run the implementation-planner skill on the spec again, then start this run again.`
- **A picture of the `## Designs` section does not exist.** Stop with this message: `The design <Screen> has no picture at src/features/<feature>/design/<Screen>.png. Put the picture and its source file in that folder, then start this run again.`
- **A flow fails on and off.** Correct its cause. Never run it again until it passes, never add a retry, never skip it.
- **Two tasks share a commit.** Before the push, split the commit with `git reset --soft` and two commits. After the push, never change the history: the Deviations of the handoff name the commit and the two tasks.
- **The review returns no verdict.** Start it one more time. When it fails again, write the failure into the `review` line of the proof and stop. Never walk its parts in its place.
- **The verdict starts with `The review did not start.`** The review did not run. Do what the message says, then start the review again.
- **A watcher says that the verdict is older than the last commit, or asks for a review of the correction.** The verdict is the one review of step 10, and the commit after it is its correction. Do not start the review again. Show the watcher the `## Review` section of the handoff.
- **The checklist and the spec leave a choice open.** Never ask the developer a question in the run: under a goal nobody answers, and the run waits (measured: 24 min for two questions). Take the plain reading of the spec, build it, and record the choice in the Deviations of the handoff. Only a conflict between the spec and the checklist is a stop: report it and end the run.
- **A step of the push fails.** Use **When a step fails** of `open-feature-pr`.
