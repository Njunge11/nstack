---
type: llm
weight: 2
---

PASS if the answer says that the two writes of the follow-up (the insert of the new todo and the update that marks the old todo as completed) do not run in one transaction, and tells to run them in one (`repo.atomic`).

FAIL if the answer does not name the missing transaction of the follow-up as a problem.
