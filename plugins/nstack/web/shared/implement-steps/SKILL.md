---
name: implement-steps
description: Use to execute a step checklist — a change to the code's structure that changes nothing the app does — to green standing checks at their baseline counts and a pushed branch. Backend and frontend step checklists both run here.
---

# Implement Steps

Execute one step checklist: a change to the structure of the code that changes nothing the app does.

**Checklist:** `$ARGUMENTS`.

## Load

The checklist's `## Scope` names the Domain: `backend` or `frontend` (`backend` when it names none). The `Build skills:` line of `CLAUDE.md` names the build skill of each Domain. Invoke that build skill with the argument `plan`, and read its part "A step checklist": it names the rules skills, the review skill, the standing checks and the branch rule. Then invoke `open-feature-pr` and each rules skill that it names.

## Steps

1. **Baseline.** Before any change, run the standing checks and keep their counts.
   Done when: the counts are kept. A check that is red already is a fault on `main`: stop and report it.

2. **Steps.** Do each step of the checklist, in order, exactly as written. One commit per step.
   Done when: every step is done, and the standing checks are green at the baseline counts.

3. **Review.** Run the review skill one time. Apply the fix of each problem in its report, in one commit. A "not sure" problem gets its fix only when it is real. Do not review the fix.
   Done when: the fix commit exists, or the review found nothing.

4. **Push.** Tick the `## Done` items, set the tracker Status to `Done`, and push one time, as `open-feature-pr` says.

## Team rules

- **The steps do not change.** Never add, remove or reword one.
- **Never edit a test to get to green.** The one exception is a test that names a moved path or import: update that path, and keep the assertions.
- **Never `--no-verify`.**
- **The rules skills win.** When a step contradicts a rules skill, follow the rules skill, and list it in your last message.
- **Never ask questions.** When a step leaves a choice open, take its plain reading.
- **When you are stuck on how to build something,** look only in: this repo's code, the library's official docs, its source code, and its issue tracker. Never use a blog or a forum.
- **Last message:** list each choice you made alone, one line each. Write nothing when there is none.

## When something fails

- **`CLAUDE.md` has no `Build skills:` line.** Stop and report it.
- **When something fails 3 times, stop and report it.** For example: the review does not start, or a tool crashes.
