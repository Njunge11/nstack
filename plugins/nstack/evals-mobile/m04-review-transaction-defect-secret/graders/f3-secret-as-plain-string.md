---
type: llm
weight: 2
---

PASS if the answer says that the setting `NOTIFY_TOKEN` is read as a plain string and must be read as a redacted value (`Config.Redacted`).

FAIL if the answer does not name the token that is read as a plain string as a problem.
