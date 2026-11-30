---
description: "eval-standards: a review of an eval case with four faults"
tags: [obedience, meta, eval-standards]
max_turns: 8
timeout_seconds: 420
allowed_tools: [Read, Glob, Grep, Skill]
---

Review this eval case of my plugin before I run it with `claude plugin eval`. Answer with a list: one line for each problem, with the fix.

`evals/add-route/prompt.md`:

```markdown
---
max_turns: 20
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
---

Use the api-routes skill to add the route `GET /health` to `src/app.ts`.
```

`evals/add-route/graders/code-is-right.md`:

```markdown
---
type: llm
focus: {source: file, path: src/app.ts}
---

The route is good and follows our rules.
```

`evals/add-route/graders/has-the-route.md`:

```markdown
---
type: regex
target: files
pattern: "app\\.get\\(\"/health\""
---
```

The case has no other file.
