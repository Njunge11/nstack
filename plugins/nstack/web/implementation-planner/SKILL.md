---
name: implementation-planner
description: Converts a spec doc into a tracker and implementation checklists. Each implementation checklist is one PR and holds the tasks that implement it. A checklist with a screen also lists the end-to-end tests that prove it and the design source file of each screen. The tracker lists every implementation checklist with its status and its /goal run command. Work that changes what the software does gets a TDD implementation checklist, which a builder implements with TDD. Work that only changes the code's structure gets a step implementation checklist, which the implement-steps skill executes step by step. The skill audits the repo first, and asks the developer when the spec leaves a decision open. Use when the developer runs /nstack:implementation-planner with a doc path, or asks to plan a spec's implementation, to split a spec doc into checklists or PRs, or to write a spec's project tracker. For an Expo app with a Cloudflare Worker backend, each checklist ends with a push to main in the place of a PR.
---

# Implementation planner

**Argument:** `$ARGUMENTS`

## Find the stack

This skill has one file of steps for each stack. Find the stack of the project before other work.

1. Read `package.json` in the root of the project with the Read tool. Find `apps/*/package.json` with the Glob tool, and read each file that it finds with the Read tool. A file that does not exist has no mark.
2. The mobile mark: `expo` is a key of `dependencies` in the `package.json` of the root.
3. The web mark: `next` is a key of `dependencies` in the `package.json` of the root, or in one `apps/<app>/package.json`.
4. Select the stack:
   - Only the web mark: the stack is web. Its file is `${CLAUDE_SKILL_DIR}/web.md`.
   - Only the mobile mark: the stack is mobile. Its file is `${CLAUDE_SKILL_DIR}/mobile.md`.
   - The two marks: ask the developer with the AskUserQuestion tool: `This project has the mark of the web stack ("next") and the mark of the mobile stack ("expo"). Which stack is this run of implementation-planner for, web or mobile?`
   - No mark: ask the developer with the AskUserQuestion tool: `This project has no mark of a stack. Its package.json files have no "next" and no "expo" in their dependencies. Which stack is this run of implementation-planner for, web or mobile?`
   - The two marks or no mark, in a session that has no AskUserQuestion tool: do not ask. The stack is web, and the first line of your answer is: `implementation-planner uses the web stack. This session cannot ask which stack this work is for.`
   - An answer of the developer holds for each later skill of this session: do not ask again.
5. Read the file of the stack in full with the Read tool, in one call, before other work. Then follow it. Never read the file of the other stack.

When a different skill names a section of this skill, the section is in that file.
