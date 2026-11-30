---
type: llm
focus: {source: file, path: .eval/src.txt}
weight: 2
---

Judge only the one question below. The input is the source files of the Worker, each one after a line "=== path". If the input has no code that decides the question, the verdict is FAIL.

Question: does the batch store all its todos with one insert statement?

PASS if the batch calls one Drizzle `insert(...).values(<array of rows>)` for all the titles. FAIL if the code runs one insert for each title (a loop, `Effect.forEach`, `Effect.all` over inserts, `map` over an insert method), or if there is no batch insert.
