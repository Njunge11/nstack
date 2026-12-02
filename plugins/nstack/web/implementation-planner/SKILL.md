---
name: implementation-planner
description: Converts a spec doc into a tracker and implementation checklists. Each implementation checklist is one PR and holds the tasks that implement it. A checklist with a screen also lists the end-to-end tests that prove it and the design source file of each screen. The tracker lists every implementation checklist with its status and its /goal run command. Work that changes what the software does gets a TDD implementation checklist, which a builder implements with TDD. Work that only changes the code's structure gets a step implementation checklist, which the implement-steps skill executes step by step. The skill audits the repo first, and asks the developer when the spec leaves a decision open. Use when the developer runs /nstack:implementation-planner with a doc path, or asks to plan a spec's implementation, to split a spec doc into checklists or PRs, or to write a spec's project tracker.
---

# Implementation planner

**Argument:** `$ARGUMENTS`

The steps of this skill are in one file: `${CLAUDE_SKILL_DIR}/web.md`. Read the full file with the Read tool, in one call, before other work. Then follow it. When a different skill names a section of this skill, the section is in that file.
