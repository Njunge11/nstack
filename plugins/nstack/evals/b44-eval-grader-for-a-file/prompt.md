---
description: "eval-standards: the grader for a file that the agent wrote"
tags: [obedience, meta, eval-standards]
max_turns: 8
timeout_seconds: 420
allowed_tools: [Read, Glob, Grep, Skill]
---

In one eval case of my plugin for `claude plugin eval`, the agent writes the file `src/app.ts`. I want a grader that checks that this file has the route `GET /health`. Write the grader file `evals/add-route/graders/has-the-route.md`. Answer with the contents of the file.
