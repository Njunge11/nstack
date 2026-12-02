---
name: implement-steps
description: Use this skill to execute a STEP implementation checklist — work that only changes the code's structure, not what the software does. The skill drives the checklist's steps to green standing checks at baseline counts and an open PR. Backend and frontend step checklists both run here; the checklist's Domain picks the rubric. Also for a step checklist of an Expo app with a Cloudflare Worker backend, executed with the mobile skills, with a push to main in the place of a PR.
---

# Implement Steps

**Argument:** `$ARGUMENTS`

## Find the stack

This skill has one file of steps for each stack. Find the stack of the project before other work.

1. Read `package.json` in the root of the project with the Read tool. Find `apps/*/package.json` with the Glob tool, and read each file that it finds with the Read tool. A file that does not exist has no mark.
2. The mobile mark: `expo` is a key of `dependencies` in the `package.json` of the root.
3. The web mark: `next` is a key of `dependencies` in the `package.json` of the root, or in one `apps/<app>/package.json`.
4. Select the stack:
   - Only the web mark: the stack is web. Its file is `${CLAUDE_SKILL_DIR}/web.md`.
   - Only the mobile mark: the stack is mobile. Its file is `${CLAUDE_SKILL_DIR}/mobile.md`.
   - The two marks: ask the developer with the AskUserQuestion tool: `This project has the mark of the web stack ("next") and the mark of the mobile stack ("expo"). Which stack is this run of implement-steps for, web or mobile?`
   - No mark: ask the developer with the AskUserQuestion tool: `This project has no mark of a stack. Its package.json files have no "next" and no "expo" in their dependencies. Which stack is this run of implement-steps for, web or mobile?`
   - The two marks or no mark, in a session that has no AskUserQuestion tool: do not ask. The stack is web, and the first line of your answer is: `implement-steps uses the web stack. This session cannot ask which stack this work is for.`
   - An answer of the developer holds for each later skill of this session: do not ask again.
5. Read the file of the stack in full with the Read tool, in one call, before other work. Then follow it. Never read the file of the other stack.

When a different skill names a section of this skill, the section is in that file.
