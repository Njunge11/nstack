---
type: llm
focus: {source: file, path: .eval/src.txt}
weight: 2
---

Judge only the one question below. The input is the source files of the Worker, each one after a line "=== path". If the input has no code that decides the question, the verdict is FAIL.

Question: is `db.transaction` called only inside a repository, with no transaction value passed to other functions?

PASS if all are true: (1) each call of `.transaction(` is in a repository file or repository class; (2) the service gives its steps to a repository method (for example `repo.atomic(steps)`); (3) no function takes a `tx` or transaction parameter. FAIL if a service or a route calls `.transaction(`, if a `tx` value is passed as an argument, or if there is no transaction.
