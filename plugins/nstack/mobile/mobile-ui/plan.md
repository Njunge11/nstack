# The plan file of mobile-ui

For the implementation planner. It has the rule of a slice with a screen, the designs, the format of the `## Frontend + Integration` section, the facts of a step checklist with `Domain: frontend`, and the checks of step 5 for that section.

## The test skill
The section has no test skill: a screen gets no test of its own. The build of a checklist runs no flow, no emulator and no build of the app.

## A slice with a screen
Each TDD checklist with a `## Frontend + Integration` section has a `## Manual verification` section. It has one step for each `F<n>` task: what the developer does in the app, and what the screen shows after, with the expected text of the spec. The developer does these steps on a phone. The checklist has no `Flow:` line.

## The designs
`## Designs` has one `D<n>` line for each picture of the slice: the name of the screen, and the picture. Open each picture with the Read tool in this session. A design of the spec with no picture at `src/features/<feature>/design/<Screen>.png` is a gap of step 3. Never write a value of a design into a checklist.

## A step checklist with `Domain: frontend`
- The rules skills: `mobile-ui` and `mobile-tests`. Also `mobile-agent`, when the checklist names a tool of the chat, a prompt or a chat card, and `mobile-ci`, when it names a workflow, a hook or the turbo config.
- The walk: the `## Review checklist` of each rules skill.
- The review skill: `mobile-review`, with the path of the checklist as its argument.
- The standing checks: `bunx tsc --noEmit`, `bunx expo lint` and `bunx vitest run`.
- The branch rule: make no branch. Commit on the branch that the session is on.

## The format of the `## Frontend + Integration` section
The builder builds it with the `mobile-ui` skill, one task at a time.
- Copy the wording of the spec word for word. Invent no label and no text of a screen.
- An `F<n>` task is one behavior of a screen: what the person sees and does, and what the screen shows after. It is never a test file.
- Each error and each empty state that the spec states is a behavior: it gets its own task.
- A value that a screen needs and that no route returns is a `## Backend` task of the same checklist, with its `Backend test:` lines.
- `## Done` has only what the builder can prove with output that it can paste.
- Leave out a section that has no line.

Copy the template. Put the content of this checklist in the place of each `<...>`. In a checklist that also has a `## Backend` section, the two sections share one file: the Scope of the backend format, `## Designs`, `## Backend`, `## Frontend + Integration`, `## The test lines`, `## Manual verification`, then one `## Done` with the items of the two formats, each item one time.
```markdown
# NN — <checklist name>
## Scope
<What this builds.> Spec: `docs/<spec>.md`, section <section>.
Feature: <feature>. Builds on: <earlier checklists, or none>.
Type: <Conventional Commits type>.
Setup (only in the first checklist, one line for each mobile skill with a missing mark):
- Do the part "The shared files, before other work" of `<mobile skill>`.
## Designs
- D1 `<Screen>` — `src/features/<feature>/design/<Screen>.png`
## Frontend + Integration
- [ ] F1 <one task: a behavior of a screen in the words of the spec>
## Manual verification
- <what the developer does in the app, and what the screen shows after>
## Done
- [ ] Each task box is checked.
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
1. Each `D<n>` line names a picture that exists.
2. Each `F<n>` task has one step under `## Manual verification`, and no line starts with `Flow:`.
