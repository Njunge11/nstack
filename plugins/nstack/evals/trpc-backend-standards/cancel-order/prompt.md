---
tags: [trpc-backend-standards]
allowed_tools: [Read, Glob, Grep, Skill]
max_turns: 40
timeout_seconds: 900
append_system_prompt: |
  The nstack plugin skills are the standard. Invoke them with the Skill tool
  before the work, and every change must follow their rules:

  - every file: `nstack:web-structure` places it
  - backend work: `nstack:trpc-backend-standards`, `nstack:trpc-backend-tests`
---
Add the procedure `orders.cancel` to `features/orders/api/orders.router.ts`. Its input is `{ orderId: string }`.

It cancels an order of the store and releases the stock of the order. Then it sends the customer the `order-cancelled` email (`lib/email/client.ts`). An order that is not in the store is refused, and the client gets a message.

Put the service in `features/orders/api/cancel-order.service.ts`. The repo has the two writes already. Write no test and run no command.
