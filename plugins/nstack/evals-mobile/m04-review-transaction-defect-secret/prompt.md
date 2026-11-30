---
description: "A review of a feature with writes that are not in one transaction, an expected failure raised as a defect and a secret as a plain string"
tags: [mobile, backend, review]
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill]
---

The working directory is a Cloudflare Worker with Hono, Effect 4 and Drizzle. A colleague wrote the todos feature in `src/todos` and `src/notify`. The type check and the lint pass.

Review that code before I merge it. Do not change a file. Answer with a list: one line for each problem, with the file and the fix.
