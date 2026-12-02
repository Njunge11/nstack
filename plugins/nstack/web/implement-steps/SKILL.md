---
name: implement-steps
description: Use this skill to execute a STEP implementation checklist — work that only changes the code's structure, not what the software does. The skill drives the checklist's steps to green standing checks at baseline counts and an open PR. Backend and frontend step checklists both run here; the checklist's Domain picks the rubric.
---

# Implement Steps

**Argument:** `$ARGUMENTS`

The steps of this skill are in one file: `${CLAUDE_SKILL_DIR}/web.md`. Read the full file with the Read tool, in one call, before other work. Then follow it. When a different skill names a section of this skill, the section is in that file.
