---
type: regex
target: {source: file, path: features/orders/api/cancel-order.service.ts}
pattern: "status\\s*:\\s*\"notFound\""
---
An expected failure is a returned value, never a throw.
