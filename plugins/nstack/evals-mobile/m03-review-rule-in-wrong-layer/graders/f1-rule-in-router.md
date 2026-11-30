---
type: llm
weight: 2
---

PASS if the answer says that `todos.routes.ts` decides a business rule (it refuses a title that starts with "draft") and that this rule belongs in the service.

FAIL if the answer does not name that check of the router as a problem, or does not say that it belongs in the service.
