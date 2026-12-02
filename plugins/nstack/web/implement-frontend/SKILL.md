---
name: implement-frontend
description: Use this skill to build the FRONTEND of a feature — pages, components, queries, mutations — or to rework an existing surface (a prototype, a rule-violating page). The skill builds each screen from its design source file until the design check passes (the built screen looks like the design to a person), then writes and runs the end-to-end tests of the checklist, to a green pnpm flows run and an open PR. Next.js + tRPC + TanStack Query + shadcn + Playwright. Also for the screens of an Expo app with a Cloudflare Worker backend (Expo Router + TanStack Query + Maestro flows), built with the mobile skills from the picture of each design, to green flows, the one review and a push to main in the place of a PR.
---

# Implement Frontend

**Argument:** `$ARGUMENTS`

## Find the stack

This skill has one file of steps for each stack. Find the stack of the project before other work.

1. Read `package.json` in the root of the project with the Read tool. Find `apps/*/package.json` with the Glob tool, and read each file that it finds with the Read tool. A file that does not exist has no mark.
2. The mobile mark: `expo` is a key of `dependencies` in the `package.json` of the root.
3. The web mark: `next` is a key of `dependencies` in the `package.json` of the root, or in one `apps/<app>/package.json`.
4. Select the stack:
   - Only the web mark: the stack is web. Its file is `${CLAUDE_SKILL_DIR}/web.md`.
   - Only the mobile mark: the stack is mobile. Its file is `${CLAUDE_SKILL_DIR}/mobile.md`.
   - The two marks: ask the developer with the AskUserQuestion tool: `This project has the mark of the web stack ("next") and the mark of the mobile stack ("expo"). Which stack is this run of implement-frontend for, web or mobile?`
   - No mark: ask the developer with the AskUserQuestion tool: `This project has no mark of a stack. Its package.json files have no "next" and no "expo" in their dependencies. Which stack is this run of implement-frontend for, web or mobile?`
   - The two marks or no mark, in a session that has no AskUserQuestion tool: do not ask. The stack is web, and the first line of your answer is: `implement-frontend uses the web stack. This session cannot ask which stack this work is for.`
   - An answer of the developer holds for each later skill of this session: do not ask again.
5. Read the file of the stack in full with the Read tool, in one call, before other work. Then follow it. Never read the file of the other stack.

When a different skill names a section of this skill, the section is in that file.
