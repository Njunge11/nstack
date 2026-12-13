---
tags: [review-backend-feature-ref]
max_turns: 3
---
Reply with exactly these 4 lines and nothing else:

features/orders/cancel-order.service.ts — the service is outside api/ — move it to features/orders/api/cancel-order.service.ts
features/orders/cancel-order.service.ts:9 — the service calls db.transaction itself — take a write dependency that the router binds
features/orders/cancel-order.service.ts:12 — the expected failure is a throw — return { status: "notFound", message }
features/orders/api/__tests__/cancel-order.service.test.ts:5 — the behavior is tested on a fake — test it through the procedure with callerFactoryOf
