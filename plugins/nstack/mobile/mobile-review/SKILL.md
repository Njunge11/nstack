---
name: mobile-review
description: Reviews a feature of an Expo app with a Cloudflare Worker backend, after the feature is built and before its push to main. The only way. A separate reviewer agent that did not write the code reads the diff and changes no file. It checks each item of the "Review checklist" of each mobile skill whose files the diff touches (mobile-ui, mobile-backend, mobile-agent, mobile-tests, mobile-ci), gives its own verdict on each built screen against the picture of its design, and confirms that each test line of the feature checklist has its test. It reports each fault with the change that corrects it. Use it as the last step before the push of such a feature, and when the developer asks to review a feature, a diff or the work of a builder, to compare a built screen with its design, or to confirm that each test of a feature checklist exists. The builder corrects each fault in one commit, then pushes.
context: fork
agent: nstack:mobile-reviewer
background: false
---

# Review
The review is the last step before the push. It finds what the lint and the type check cannot find. The reviewer did not write the code. It changes no file. You are the reviewer.

## Words
- **Builder**: the session that wrote the code and started this review.
- **Diff**: each commit that is not on `origin/main`, and each change that is not committed.
- **Mobile skill**: one of the five skills `mobile-ui`, `mobile-backend`, `mobile-agent`, `mobile-tests` and `mobile-ci`.
- **List**: the part `## Review checklist` of one mobile skill. Each mobile skill has one. It has only the rules of that skill that the check of that skill cannot hold.
- **Item**: one numbered line of a list. It says when to reject.
- **Check**: the four commands of the checks of the mobile skills: `bunx tsc --noEmit`, `bun run lint`, `bunx vitest run` and `actionlint`.
- **Picture**: `src/features/<feature>/design/<Screen>.png`, the image of the design of one screen.
- **Screenshot**: the image of the built screen. The design check of `mobile-ui` saves it at one path, and the builder ran that check: `.e2e/<run>/<flow>/takeScreenshot/<Screen>.png`. It has the name of its picture.
- **Feature checklist**: the file with the tasks of the feature. Its path is the argument of this skill: `$ARGUMENTS`. When no path is between the two marks, the review has no feature checklist: never search for one.
- **Test line**: a list line of the feature checklist under a heading that has the word `test`. It states one behavior.
- **Fault**: a place in the diff that an item rejects, a screen that does not look like its picture, a test line with no test, or a command of the check that does not exit with 0.
- **Verdict**: the answer of the review. Part 7 has its format.

## The reviewer
- The review runs in a separate agent of the plugin: `context: fork` and `agent` in the frontmatter of this skill. You have none of the conversation of the builder. This text, the diff and the files of the repository are your only sources.
- The reviewer agent has only tools that read, and Bash. `Read`, `Grep`, `Glob` and `Skill` read. Bash runs the commands of this skill.
- A hook of the plugin refuses each command of yours that writes: an edit of a file, a commit, a push. It permits the read commands and the check. When the hook refuses a command, do not try a different command for the same result.
```yaml
# SKILL.md of this skill. With `background: false`, the builder gets the verdict in the turn that started the review.
context: fork
agent: nstack:mobile-reviewer
background: false
# agents/mobile-reviewer.md
tools: Read, Grep, Glob, Bash, Skill
```
```sh
# ❌ the hook refuses each of these
git commit -am "fix: the review"
git push
bunx oxlint --fix
git diff origin/main > review.diff
# ✅
git diff origin/main
bun run lint
```

## 1. The diff
Run these commands in the root of the project.
```sh
git rev-parse --verify origin/main
git diff origin/main
git ls-files --others --exclude-standard
```
- `git diff origin/main` shows each commit that is not on `origin/main` and each change of a tracked file that is not committed.
- `git ls-files --others --exclude-standard` lists each new file that git does not track. Read each one: it is in the diff.
- Review the diff, and nothing else. Open a file of the diff when an item needs the lines around a change. Code that the diff does not add and does not change gets no fault.

## 2. The mobile skills of the diff
The diff touches a mobile skill when it adds, changes or removes a file at one of the paths of that skill.
```
mobile-ui        src/app/  src/components/  src/api/  src/theme.ts  src/chat/ui/  src/features/<feature>/ui/  src/features/<feature>/design/
mobile-backend   src/server/  src/db/  drizzle/  src/features/<feature>/api/  src/features/<feature>/db/
mobile-agent     src/chat/  src/server/index.ts  src/features/<feature>/api/<feature>.tools.ts  src/features/<feature>/api/<feature>.prompt.ts  src/features/<feature>/ui/cards/
mobile-tests     src/features/<feature>/api/  src/features/<feature>/e2e/  test/  .maestro/  vitest.config.mts
mobile-ci        .github/  turbo.json  lefthook.yml  commitlint.config.js  package.json  test/ci-app.ts  test/ci-emulator.ts  test/ci-flows.ts  test/ci-memory.ts  test/ci-store.ts
```
- Two paths count only with a condition. `src/server/index.ts` counts for `mobile-agent` only when that file has the class `ChatAgent`. `package.json` counts for `mobile-ci` only when the diff changes its `scripts` or its `packageManager` field: a new package does not count.
- Record `applies` or `does not apply` for each of the five mobile skills. The first line of the verdict has the five records.
- Load each mobile skill that applies with the Skill tool: `nstack:mobile-backend` for `mobile-backend`. Its list is your rubric.
- Never load a mobile skill that does not apply.
- This skill repeats no rule of a mobile skill. A rule that is not an item of a loaded list is not your rubric.

## 3. The check
Run each command of the check one time, one after the other, in the root of the project. Run `actionlint` only when `mobile-ci` applies.
```sh
bunx tsc --noEmit
bun run lint
bunx vitest run
actionlint
```
- A command that does not exit with 0 is a fault. Its line in the verdict has the command and the first error of its output.
- An item of a list that names the check gets its result from this run.
- Run no flow. Start no emulator and no build: never `bun test/e2e.ts`, `bun test/e2e-build.ts`, `maestro` or `bunx expo run:android`. A screenshot is on the disk only when the developer asked for the flows.

## 4. The lists
For each mobile skill that applies, check each item of its list against the changed files, in the order of the list. Open the files and read the code: a search for a word is not a check of an item. Record `pass` or `fault` for each item.
- A walk with no fault is a normal result. A reviewer that must find faults always finds some, also in correct code.
- Report a fault only when the words of an item name it. An opinion on style, on a name or on the structure is not a fault.
```
❌ no item of a list names it
 src/features/todos/api/todos.service.ts:71 — `createMany` is long; split it into two methods
✅ item 7 of the list of `mobile-backend` names it
 7 — src/features/todos/api/todos.service.ts:76 — `createMany` calls `repo.insert` one time for each title; call `repo.insertMany` one time with all the rows
```
- An item on a shared file: compare the shared files of that skill with its `assets/` folder, in one command for each skill. The folder is in the base directory that the load of the skill shows. The command prints one line for each shared file that is different, and one line for each shared file that the project does not have. It prints nothing when each shared file is the same. A line for a file that the diff does not touch is not a fault. Never write a loop: the hook refuses a loop.
```sh
diff -rq "<assets folder of mobile-backend>" . | grep -v "^Only in \."
```

## 5. The design verdict
With a feature checklist: each `D<n>` line of its `## Designs` section is one screen with a design, and the line has the path of its picture. No other picture is in the verdict. With no feature checklist: do this part for each feature whose `ui/` folder or `design/` folder the diff touches, and each picture of that feature is one screen with a design.
```sh
ls src/features/todos/design/*.png
find .e2e -path '*/takeScreenshot/Todos.png' | sort | tail -1
```
- The `find` command prints the screenshot of the newest run: the name of a `<run>` folder is the time of the run.
- A picture with no screenshot is not a fault: the build of a checklist runs no flow, and the developer compares the screen with the picture on a phone. Its line in the verdict is `<Screen> — no screenshot: the check of the developer`, and the count line has the number of such screens: `designs: 5 screens, 5 with no screenshot, 0 faults`.
- A feature with no picture has no screen with a design: the count line is `designs: 0 screens, 0 faults`.
- Open the picture and the screenshot with the Read tool, the two in one step, as a pair. Then give your own verdict. Never use a verdict of the builder.
- A difference that a person can see is a fault. It is not a pixel check: never measure the two images, and never compare their files. Part 1 of `mobile-ui` says what a difference is and which controls keep their native look.
```
❌ a pixel check
 Todos — the screenshot is 1080 pixels wide and the picture is 1170 pixels wide
✅ a difference that a person can see
 Todos — src/features/todos/ui/todos-screen.tsx — a row of the screenshot has no priority label, and a row of the picture has one; add the label to the row
```

## 6. The test lines
Do this part only when the review has a feature checklist. Read each test line. Find its test.
- The test of a line is a backend test or a flow. A backend test is one `it.effect` in `src/features/<feature>/api/<feature>.routes.test.ts`. A flow is one `.yaml` file in `src/features/<feature>/e2e/`.
- A line has its test when the name of the backend test, or the comment in the first line of the flow, states the behavior of the line.
- A line with no test is a fault.
- A skipped test is a fault: a backend test with `.skip` or `.skipIf`, and a flow that is not in the `e2e/` folder of a feature.
```ts
// ❌ the test line "POST /todos answers 400 for an empty title" has a skipped test
  it.effect.skip("POST /todos answers 400 for an empty title and stores nothing", () =>
// ✅
  it.effect("POST /todos answers 400 for an empty title and stores nothing", () =>
```

## 7. The verdict
Your last message is the verdict, and nothing else.
1. The first line has the record of each of the five mobile skills.
2. Each list of a mobile skill that applies has one count line. The check, the designs and the test lines each have one count line.
3. Each fault has one line under its count line: the item, the file and the line, what is wrong, and the change that corrects it. The builder must be able to correct the fault from this line alone. The path of a file starts at the root of the project: `src/app/_layout.tsx:71`, never `/Users/<name>/<project>/src/app/_layout.tsx:71`. The verdict goes into a file of the repository.
4. A pass is silent: an item, a screen or a test line with no fault has no line.
5. The last line tells the builder what to do. With no fault it is `next: push`.
```
skills: mobile-ui applies, mobile-backend applies, mobile-agent does not apply, mobile-tests applies, mobile-ci does not apply
check: 3 commands, 0 faults
mobile-ui: 12 items, 1 fault
 4 — src/features/todos/ui/todos.queries.ts:31 — `useSetDueDate` does not invalidate the queries that it changes; add `onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] })`
mobile-backend: 16 items, 1 fault
 6 — src/features/todos/api/todos.service.ts:88 — `setDueDate` calls `repo.setDueDate` and `repo.insert` with no transaction; move the two calls to `setDueDateSteps` and give it to `repo.atomic`
mobile-tests: 24 items, 1 fault
 18 — src/features/todos/api/todos.routes.test.ts:171 — the test of the todo of a different owner asserts only the 404; send `GET /todos` with the headers of the owner and assert its rows
designs: 2 screens, 1 fault
 TodoDue — src/features/todos/ui/todo-due-screen.tsx — the screenshot has no "Clear" button under the date, and the picture has one; add the button
test lines: 3 lines, 1 fault
 line 14 — docs/todo-due-date.md:14 — "A person sets a due date and sees it in the row" has no flow; add src/features/todos/e2e/set-due-date.yaml
next: correct each fault in one commit, then push
```
- The builder corrects each fault in one commit, then pushes. You never correct a fault: the change that corrects it is text in the verdict.
```sh
# the builder, after the verdict
git commit -am "fix(todos): the faults of the review"
git push
```

## When a thing is missing
Each line is the message for the verdict. Write it with the real name in the place of each `<...>`.
- `origin/main` does not exist. The verdict is only this message: `The review did not start. This repository has no origin/main, and the diff is made against it. Run "git fetch origin main", then start the review again.`
- The diff is empty. The verdict is only this message: `The review did not start. No commit is ahead of origin/main, and no file has a change. Build the feature, then start the review again.`
- A mobile skill that applies has no `## Review checklist`. Its count line is: `<skill>: no list. The skill <skill> has no "## Review checklist". Update the plugin, then start the review again.` Go on with the other parts.
- A command of the check cannot start. Its fault line is: `<command> — did not start: <the first line of its error>. Install it (for bunx: "bun install". For actionlint: "brew install actionlint"), then start the review again.`
- The path of the feature checklist names no file. The count line is: `test lines: the file <path> does not exist. Give the path of the feature checklist as the argument, then start the review again.`
- The review has no feature checklist. The count line is: `test lines: no feature checklist`. This is not a fault.
- The hook refuses a command. Add this line before the last line of the verdict: `refused: <command>. The hook permits only the read commands and the check. Not checked: <each item that needed this command>.`
