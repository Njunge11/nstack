---
name: open-feature-pr
description: Owns the branch, title, and body conventions for a pull request, plus the language rules, and the push straight to main for a repo that has no PRs. Use when an implementation checklist's work is complete and its PR must be opened, or its commits pushed to main. The skill opens the PR with gh and returns the URL, or pushes to main and returns the commit. For an Expo app with a Cloudflare Worker backend, it opens no PR and makes no branch, does the push to main in the place of a PR, and watches the CI run of the pushed commit.
---

# Open Feature PR

## Find the stack

This skill has one file of steps for each stack. Find the stack of the project before other work.

1. Read `package.json` in the root of the project with the Read tool. Find `apps/*/package.json` with the Glob tool, and read each file that it finds with the Read tool. A file that does not exist has no mark.
2. The mobile mark: `expo` is a key of `dependencies` in the `package.json` of the root.
3. The web mark: `next` is a key of `dependencies` in the `package.json` of the root, or in one `apps/<app>/package.json`.
4. Select the stack:
   - Only the web mark: the stack is web. Its file is `${CLAUDE_SKILL_DIR}/web.md`.
   - Only the mobile mark: the stack is mobile. Its file is `${CLAUDE_SKILL_DIR}/mobile.md`.
   - The two marks: ask the developer with the AskUserQuestion tool: `This project has the mark of the web stack ("next") and the mark of the mobile stack ("expo"). Which stack is this run of open-feature-pr for, web or mobile?`
   - No mark: ask the developer with the AskUserQuestion tool: `This project has no mark of a stack. Its package.json files have no "next" and no "expo" in their dependencies. Which stack is this run of open-feature-pr for, web or mobile?`
   - The two marks or no mark, in a session that has no AskUserQuestion tool: do not ask. The stack is web, and the first line of your answer is: `open-feature-pr uses the web stack. This session cannot ask which stack this work is for.`
   - An answer of the developer holds for each later skill of this session: do not ask again.
5. Read the file of the stack in full with the Read tool, in one call, before other work. Then follow it. Never read the file of the other stack.

When a different skill names a section of this skill, the section is in that file.
