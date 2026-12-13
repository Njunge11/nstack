---
type: regex
target: {source: file, path: features/orders/api/orders.router.ts}
pattern: "write\\s*:[\\s\\S]{0,120}\\.transaction\\("
---
The composition root binds `write` to db.transaction, one time.
