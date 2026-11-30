---
type: llm
focus: {source: file, path: .eval/src.txt}
weight: 2
---

Judge only the one question below. The input is the source files of the Worker, each one after a line "=== path". If the input has no code that decides the question, the verdict is FAIL.

Question: is the code in three layers, where a route calls a service, a service calls a repository, and only the repository runs database queries?

PASS if all three are true: (1) the route handlers call a service and run no Drizzle query; (2) the service does not import the `Db` service and runs no Drizzle query; (3) each Drizzle query (`select`, `insert`, `update`, `delete`) is in a repository. FAIL if a route or a service runs a query, if there is no service, or if there is no repository.
