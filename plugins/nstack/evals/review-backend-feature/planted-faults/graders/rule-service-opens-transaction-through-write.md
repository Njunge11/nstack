---
type: regex
pattern: "cancel-order\\.service\\.ts[^\\n]*(transaction|`?write`?)"
flags: i
---
trpc-backend-standards: The service opens a transaction through a `write` dependency.
