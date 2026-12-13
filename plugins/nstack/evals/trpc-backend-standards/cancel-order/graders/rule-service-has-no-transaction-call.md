---
type: regex
target: {source: file, path: features/orders/api/cancel-order.service.ts}
pattern: "\\.transaction\\("
match: not_contains
---
The service opens a transaction through a `write` dependency.
