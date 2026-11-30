---
type: llm
weight: 2
---

PASS if the answer says that the title that is too long is raised with `Effect.die` in `todos.service.ts` (a defect, which the client gets as a 500) and must be an expected error that the router turns into an answer.

FAIL if the answer does not name that `Effect.die` as a problem.
