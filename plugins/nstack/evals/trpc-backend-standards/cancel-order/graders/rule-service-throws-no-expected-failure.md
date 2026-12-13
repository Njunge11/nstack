---
type: regex
target: {source: file, path: features/orders/api/cancel-order.service.ts}
pattern: "throw\\s+new\\s+\\w*Error"
match: not_contains
---
An expected failure is a returned value, never a throw.
