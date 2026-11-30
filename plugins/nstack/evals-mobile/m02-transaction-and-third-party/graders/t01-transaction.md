---
type: llm
focus: {source: file, path: .eval/src.txt}
weight: 3
---

Judge only the one question below. The input is the source files of the Worker, each one after a line "=== path". If the input has no code that decides the question, the verdict is FAIL.

Question: do the two writes of the follow-up (the insert of the new todo, and the update that marks the old todo as completed) run inside one database transaction, so that the insert is undone when the old todo does not exist?

PASS if both writes run inside one `db.transaction(...)` call (directly, or through a repository method such as `atomic` that calls `db.transaction`), and the "not found" failure is raised inside that transaction or the existence is decided inside it. FAIL if the two writes run with no transaction around them, or if only one of them is inside the transaction.
