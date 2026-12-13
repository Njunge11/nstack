---
type: regex
pattern: "cancel-order\\.service\\.ts[^\\n]*(throw|return)"
flags: i
---
trpc-backend-standards: An expected failure is a returned value, never a throw.
