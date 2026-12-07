# The plan file of mobile-backend

For the implementation planner. It has the baseline of the repo, the test skill of the `## Backend` section, the format of that section, the facts of a step checklist with `Domain: backend`, and the checks of step 5 for that section.

## The baseline of the repo
The project is an Expo app with a Cloudflare Worker backend. Look for two things with the Read tool and the Glob tool: `package.json` in the root, and a file in `src/app/`. When one is missing, stop with this message, with the missing thing in the place of `<...>`:
`The planner did not start. This folder has no Expo project: <package.json | a file in src/app/> is missing. Create the project with "bun create expo", then start the planner again.`

Then find each mobile skill whose shared files the project does not have. One shared file is the mark of each skill, in this order: `src/theme.ts` for `mobile-ui`, `eslint.worker.js` for `mobile-backend`, `eslint.tests.js` for `mobile-tests`, `turbo.json` for `mobile-ci`, `eslint.agent.js` for `mobile-agent`. A missing mark never stops the planner. Each skill with a missing mark gets one `Setup` line in the Scope of the first checklist, in the same order. `mobile-agent` gets its line only when the spec names a tool of the chat, a prompt or a chat card.

## The test skill
Load `mobile-tests` with the Skill tool, in one call, before you write the first checklist. Its part 1 says which tests a behavior gets.

## A step checklist with `Domain: backend`
- The rules skills: `mobile-backend` and `mobile-tests`. Also `mobile-agent`, when the checklist names a tool of the chat, a prompt or a chat card, and `mobile-ci`, when it names a workflow, a hook or the turbo config.
- The walk: the `## Review checklist` of each rules skill.
- The review skill: `mobile-review`, with the path of the checklist as its argument.
- The standing checks: `bunx tsc --noEmit`, `bunx expo lint` and `bunx vitest run`.
- The branch rule: make no branch. Commit on the branch that the session is on.

## The format of the `## Backend` section
The builder builds it with the `mobile-backend` skill, one task at a time.
- Copy the wording of the spec word for word. Invent no label and no text.
- A task is one behavior that a client of the route can observe, with the expected values of the spec. A task is never a test file: the builder writes the tests of a task inside that task, in the commit of that task.
- Each error that the spec states is a behavior: it gets its own task.
- `## The test lines` has one line for each backend test. Each behavior gets these lines, and no others: one for the happy path, one for each error that the entry point can return, one for each guardrail. The guardrails of a route are: an input that fails the check, a row of a different owner, a page size above the maximum, a repeated write.
- A test line states one behavior: the action and the expected result, with the expected text of the spec. It starts with `Backend test:`.
- Nothing of the chat agent gets a test line: no tool, no prompt, no chat message.
- The checklist has no `Flow:` line: the build of a checklist runs no flow, no emulator and no build of the app.
- `## Done` has only what the builder can prove with output that it can paste. A check that only a person can do goes under `## Manual verification`: the developer does it.
- Leave out a section that has no line.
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
## Backend
- [ ] <one task: a behavior with the expected values of the spec>
## The test lines
Backend tests: `src/features/<feature>/api/<feature>.routes.test.ts`.
- [ ] Backend test: <the action and the expected result>
## Manual verification
- <a check of the spec that only the developer can do>
## Done
- [ ] Each task box and each line of `## The test lines` is checked.
- [ ] Each `Backend test:` line has one `it.effect` whose name states it.
- [ ] The check exits with 0 in this transcript: `bunx tsc --noEmit`, `bunx expo lint` and `bunx vitest run`.
- [ ] `git log` shows one commit for each task, or the Deviations of the handoff name each commit that has two tasks.
- [ ] <a check that the spec states and the builder can prove, word for word>
- [ ] `docs/<project>/handoffs/NN-<slug>.md` exists, and its `## Review` section has the one `mobile-review` verdict, whole.
- [ ] The `## Review` section names the one commit, made after the review, that corrects its faults, or it says `No fault.` The review ran one time.
- [ ] The tracker Status is `Done`.
- [ ] The commit is on `main`: the line of `git log --oneline -1 origin/main` pasted.
- [ ] The CI run of that commit: its run id and `success` pasted.
```

## The checks of step 5
1. No test line is a test of the chat agent, and no line starts with `Flow:`.
2. Each `## Done` item that proves a command is met by output that the command prints on each run.
