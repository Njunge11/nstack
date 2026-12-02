# Implementation planner: the mobile path

## Contents
- The project
- The steps (1: read the spec, 2: audit the project, 3: resolve the gaps, 4: split the work, 5: check your output)
- When a step fails
- TDD checklist
- Step checklist
- Tracker template

Write documents only. Write no code and no test. Make no branch. Run no checklist.

## The project
The project is an Expo app with a Cloudflare Worker backend. Before step 1, look for two things with the Read tool and the Glob tool: `package.json` in the root, and a file in `src/app/`. When one is missing, stop with this message, with the missing thing in the place of `<...>`:
`The planner did not start. This folder has no Expo project: <package.json | a file in src/app/> is missing. Create the project with "bun create expo", then start the planner again.`

## The steps
**Step 1: Read the spec.** The spec is the doc at the path of the **Argument** line of `SKILL.md`. Read the full document.
**Step 2: Audit the project.** Read the code. Collect what the checklists need: what exists, what must be added, what must change. Each fact about the project that you write into a checklist is a fact that you read in the project in this session, never from memory.
Then find each mobile skill whose shared files the project does not have. One shared file is the mark of each skill, in this order: `src/theme.ts` for `mobile-ui`, `eslint.worker.js` for `mobile-backend`, `eslint.tests.js` for `mobile-tests`, `turbo.json` for `mobile-ci`, `eslint.agent.js` for `mobile-agent`. A missing mark never stops the planner. Each skill with a missing mark gets one `Setup` line in the Scope of the first checklist, in the same order. `mobile-agent` gets its line only when the spec names a tool of the chat, a prompt or a chat card.
**Step 3: Resolve the gaps with the developer.** Two kinds of gap stop the work: the spec leaves open a detail that a checklist needs, or the audit shows that the spec is wrong about the project. A detail that a mobile skill decides is not a gap: the checklist follows the skill. For each gap, ask the developer. Write the answer into the spec as the rule that it sets, in the words of the spec. Then continue from the changed spec. Never design the answer yourself. Your last report has one line for each gap: the rule, and the answer of the developer word for word.
**Step 4: Split the work into checklists.**
- One checklist is one slice: the smallest change that a person can verify on the running app. A slice has all that this change needs: the backend, the screen, and each table, migration and tool of the chat between them. A backend change that no screen shows is not a slice: it goes into the slice that shows it.
- Each checklist depends only on earlier checklists.
- A checklist has a maximum of 15 tasks, its `## Backend` and `## Frontend + Integration` sections together. The lines of `## The test lines` are not tasks and do not count. A slice with more than 15 tasks becomes two checklists in order, split where a person can verify the first on the running app. With no such point, keep it whole and write the task count in its tracker row.
- A builder is the session that builds one checklist, task by task. The developer starts it with the /goal command of the checklist. Only the review runs in a separate agent.
- Before you write the first checklist, load `mobile-tests` with the Skill tool, in one call. Its part 1 says which tests a behavior gets.
- Work that changes what the software does gets a TDD checklist. Work that changes only the structure of the code gets a step checklist. Work that changes the two is split into one of each. When you cannot tell, ask the developer.
- Each checklist gets its Conventional Commits type: `feat`, `fix`, `chore`, `refactor`. The type starts each commit message of the builder.
- Write each checklist as `docs/<project>/checklists/NN-<slug>.md`. Then write the tracker as `docs/<project>/tracker.md`, from **Tracker template**. The tracker has the /goal command of each checklist. Copy the one line that fits the checklist:
```
# a TDD checklist with a `## Backend` section and a `## Frontend + Integration` section
/goal the implement-backend skill was run on docs/<project>/checklists/NN-<slug>.md for its Backend section, then the implement-frontend skill was run on the same checklist for its Frontend + Integration section, and every item in its Done section is shown satisfied in the transcript. Every step under Manual verification is the developer's check and never holds the goal open. The review verdict is the last review run's verdict.
# a TDD checklist with only a `## Backend` section
/goal the implement-backend skill was run on docs/<project>/checklists/NN-<slug>.md and every item in its Done section is shown satisfied in the transcript. Every step under Manual verification is the developer's check and never holds the goal open. The review verdict is the last review run's verdict.
# a TDD checklist with only a `## Frontend + Integration` section
/goal the implement-frontend skill was run on docs/<project>/checklists/NN-<slug>.md and every item in its Done section is shown satisfied in the transcript. Every step under Manual verification is the developer's check and never holds the goal open. The review verdict is the last review run's verdict.
# a step checklist
/goal the implement-steps skill was run on docs/<project>/checklists/NN-<slug>.md and every step and every Done item in it is shown satisfied in the transcript; for each Done item the pasted proof is the command, its final summary output, and its exit status — full output is not required. The review verdict is the last review run's verdict.
```
**Step 5: Check your output.** Check each file that you wrote. Correct each miss, then check again.
1. Each path of the File column of the tracker table names a file, and each file in `checklists/` is in the tracker table.
2. The path in each /goal command is the real path of its checklist, and the command is the line of step 4 for the sections that the checklist has.
3. The numbers agree in the tracker table, in the file names and in the labels of the commands. No two checklists share a number.
4. Each box is `[ ]`, and each checklist of this run has the Status `Not started`. The builder ticks the boxes.
5. Each heading and each label of a checklist comes from its template.
6. Each `D<n>` line names a picture that exists and a `Flow:` line of the same checklist.
7. No task is only a test, and no test line is a test of the chat agent.
8. Each TDD checklist with a `## Frontend + Integration` section has one `Flow:` line or more. Each TDD checklist with only a `## Backend` section has a `## Manual verification` section with one step or more.
9. No two `## Done` items prove the same thing, and each `## Done` item that proves a command is met by output that the command prints on each run.
10. Each rule that this run wrote into the spec has its line in your last report, with the answer of the developer. The spec has no quote of the developer.

## When a step fails
- **The Argument line is empty, or the spec does not exist.** Do not guess a path. Ask the developer for the path of the spec.
- **The developer does not resolve a gap of step 3.** Stop and report the open question. Never write a checklist over a gap.
- **`docs/<project>/tracker.md` exists.** Add the rows and the commands of this run. Keep each row that is there, with its number and its Status. Never give a new number to an old checklist.
- **A check of step 5 fails two times on one file.** Stop and report the file, the check and the correction that you tried.

## TDD checklist
The builder builds it with the `implement-backend` skill and the `implement-frontend` skill, one task at a time.
- Copy the wording of the spec word for word. Invent no label and no text of a screen.
- A task is one behavior that a person or a client of the route can observe, with the expected values of the spec. A task is never a test file: the builder writes the tests of a task inside that task, in the commit of that task.
- `## Backend` has the tasks of the Worker code. `## Frontend + Integration` has the `F<n>` tasks: each one is a behavior of a screen, what the person sees and does, and what the screen shows after.
- Each error and each empty state that the spec states is a behavior: it gets its own task.
- `## The test lines` has one line for each test. Each behavior gets these lines, and no others: one for the happy path, one for each error that the entry point can return, one for each guardrail. The guardrails of a route are: an input that fails the check, a row of a different owner, a page size above the maximum, a repeated write.
- A test line states one behavior: the action and the expected result, with the expected text of the spec. It starts with its kind: `Backend test:` or `Flow:`.
- A behavior that a backend test can prove gets a `Backend test:` line. A `Flow:` line is only for a behavior that only a screen shows.
- Nothing of the chat agent gets a test line: no tool, no prompt, no chat message.
- `## Designs` has one `D<n>` line for each picture of the slice: the name of the screen, the picture, and the `Flow:` line whose flow opens the screen. Open each picture with the Read tool in this session. The screenshot of the design check gets the name of its picture: `<Screen>`. A design of the spec with no picture at `src/features/<feature>/design/<Screen>.png` is a gap of step 3. Never write a value of a design into a checklist.
- `## Done` has only what the builder can prove with output that it can paste. A check that only a person can do goes under `## Manual verification`: the developer does it.
- Leave out a section that has no line, and each `## Done` item of a section that the checklist does not have.
```
❌ - [ ] todos.routes.test.ts covers `POST /todos`                    a task that is a test file
✅ - [ ] `POST /todos` stores the todo and answers 201
❌ - [ ] `POST /todos` works                                          a test line with no kind and no expected result
✅ - [ ] Backend test: POST /todos answers 400 for an empty title and stores nothing
```
Copy the template. Put the content of this checklist in the place of each `<...>`.
```markdown
# NN — <checklist name>
## Scope
<What this builds.> Spec: `docs/<spec>.md`, section <section>.
Feature: <feature>. Builds on: <earlier checklists, or none>.
Type: <Conventional Commits type>.
Setup (only in the first checklist, one line for each mobile skill with a missing mark):
- Do the part "The shared files, before other work" of `<mobile skill>`.
## Designs
- D1 `<Screen>` — `src/features/<feature>/design/<Screen>.png` — <the `Flow:` line whose flow opens the screen>
## Backend
- [ ] <one task: a behavior with the expected values of the spec>
## Frontend + Integration
- [ ] F1 <one task: a behavior of a screen in the words of the spec>
## The test lines
Backend tests: `src/features/<feature>/api/<feature>.routes.test.ts`. Flows: `src/features/<feature>/e2e/<scenario>.yaml`.
- [ ] Backend test: <the action and the expected result>
- [ ] Flow: <what the person does, and what the screen shows after>
## Manual verification
- <a check of the spec that only the developer can do>
## Done
- [ ] Each task box and each line of `## The test lines` is checked.
- [ ] Each `Backend test:` line has one `it.effect` whose name states it, and each `Flow:` line has one flow whose first line states it in a comment.
- [ ] The check exits with 0 in this transcript: `bunx tsc --noEmit`, `bunx expo lint` and `bunx vitest run`.
- [ ] `bun test/e2e.ts` exits with 0 in this transcript.
- [ ] Each D item has its verdict: the path of its screenshot, and `no difference` or each corrected difference with file:line.
- [ ] `git log` shows one commit for each task, or the Deviations of the handoff name each commit that has two tasks.
- [ ] <a check that the spec states and the builder can prove, word for word>
- [ ] `docs/<project>/handoffs/NN-<slug>.md` exists, and its `## Review` section has the one `mobile-review` verdict, whole.
- [ ] The `## Review` section names the one commit, made after the review, that corrects its faults, or it says `No fault.` The review ran one time.
- [ ] The tracker Status is `Done`.
- [ ] The commit is on `main`: the line of `git log --oneline -1 origin/main` pasted.
- [ ] The CI run of that commit: its run id and `success` pasted.
```

## Step checklist
The builder executes it with the `implement-steps` skill, one step at a time.
- Write only the work into `## Steps`: no step that loads a skill, and no step for the baseline. The `Domain` line names the mobile skill that governs the changes: `backend` is `mobile-backend`, `frontend` is `mobile-ui`.
- Each step is a mechanical rule. It names the files and the exact change, so that two builders make the same diff from it.
```
❌ make the row of a todo a shared component
✅ move `src/features/todos/ui/todo-row.tsx` to `src/components/`, and change each import of `@/features/todos/ui/todo-row`
```
- `## Done` has verification from two sources only: the check, with the same counts as the baseline, and verification that the spec states, word for word.
```markdown
# NN — <checklist name>
## Scope
<What this checklist does.> Spec: `docs/<spec>.md`, section <section>.
Builds on: <earlier checklists, or none>.
Type: <Conventional Commits type>.
Domain: <backend or frontend>.
## Steps
1. <one step: the files and the exact change>
## Manual verification
- <verification of the spec that only the developer can do>
## Done
- [ ] The check exits with 0, with the counts of the baseline: `bunx tsc --noEmit`, `bunx expo lint` and `bunx vitest run`, output pasted.
- [ ] <verification that the spec states and the builder can prove, word for word>
- [ ] `docs/<project>/handoffs/NN-<slug>.md` exists, and its `## Review` section has the one `mobile-review` verdict, whole.
- [ ] The `## Review` section names the one commit, made after the review, that corrects its faults, or it says `No fault.` The review ran one time.
- [ ] The tracker Status is `Done`.
- [ ] The commit is on `main`: the line of `git log --oneline -1 origin/main` pasted.
- [ ] The CI run of that commit: its run id and `success` pasted.
```

## Tracker template
Copy the block into `docs/<project>/tracker.md`. Put the content in the place of each `<...>`.
````markdown
# <Project> — Tracker
Builders may edit only the Status column. Status is one of: Not started, In progress, Done.

| #   | Implementation checklist | File                     | Status      |
| --- | ------------------------ | ------------------------ | ----------- |
| 01  | <name>                   | checklists/01-<slug>.md  | Not started |

## Run commands
**01 — <name>**:
```
<the /goal command of the checklist, from step 4>
```
````
