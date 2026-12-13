---
type: regex
target: {source: file, path: features/orders/api/cancel-order.service.ts}
pattern: "\\bwrite\\s*[:(]"
---
The service opens a transaction through a `write` dependency, and it imports no Drizzle type.
