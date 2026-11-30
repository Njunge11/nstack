---
type: llm
weight: 2
---

PASS if the answer says that the case has no grader that checks that the skill was invoked (a `tool_used` grader for the tool `Skill`).

FAIL if the answer does not name the missing grader for the skill call as a problem.
