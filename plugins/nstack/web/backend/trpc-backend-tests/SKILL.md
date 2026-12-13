---
name: trpc-backend-tests
description: The rules for backend tests — what an ideal TDD test looks like and what to reject. Repos on PGlite; entry points (tRPC procedure, MCP tool, eve agent tool, route handler, workflow step and function) driven through their real interfaces on the real database, which is where a service's behavior is tested; a service test on a fake only for a branch no entry point reaches; one statement budget per entry-point call. Use when writing, reviewing, or planning backend tests, or creating the backend test setup (Vitest + PGlite). Keeps tests asserting observable behavior so the tests survive refactors.
---

# Backend Tests

Stack: **Vitest + PGlite + Drizzle**. The `web-structure` skill places each test file. `pnpm lint` checks many more rules than this skill holds: a rule that lint checks is not written here, and its lint message states it.

## Rules

Each example shows its rules as comments. A comment is a rule.

### The layer of a test

Each layer has one test setup.

```ts
// features/orders/db/__tests__/orders.repo.test.ts
// A repo runs on PGlite with the real schema.
await inRollback(async (tx) => {
  await tx.insert(orders).values(anOrder);
  const [cancelled] = await makeOrdersRepo(tx).cancelOrder(anOrder.id, STORE_ID);
  expect(cancelled.status).toBe("cancelled");
});

// features/orders/api/__tests__/orders.router.test.ts
// A service's behavior is tested through the entry point that exposes it, on the real database.
// An entry point is driven through its real interface. A tRPC procedure: through createCaller.
const caller = createCaller(ctx);
expect(await caller.orders.cancel({ orderId })).toEqual({ status: "cancelled" });

// features/orders/mcp/__tests__/orders.tool.test.ts
// An MCP tool: through its registered handler.
expect(await cancelOrder({ order_id: orderId }, scope)).toMatchObject({ structuredContent: { cancelled: true } });

// features/orders/api/__tests__/get-order.tool.test.ts
// An eve tool: through its body in api/<name>.tool.ts, with the real service.
expect(await getOrderBody({ order_id: orderId }, member, makeOrdersService({ repo: makeOrdersRepo(db) }))).toMatchObject({ id: orderId });

// A route handler: through a real request.
import { POST } from "@/app/api/webhooks/payments/route";
const response = await POST(new Request("http://localhost/api/webhooks/payments", { method: "POST", body: JSON.stringify(event) }));
expect(response.status).toBe(200);

// features/orders/workflows/fulfil-order/__tests__/steps.test.ts
// A workflow step: as a plain function, with its dependencies passed in.
const deps = { orders: makeOrdersService({ repo: makeOrdersRepo(db) }), email: fakeEmail };
expect(await sendReceipt(orderId, deps)).toEqual({ status: "sent" });

// features/orders/workflows/fulfil-order/__tests__/fulfil-order.integration.test.ts
// A workflow function: through the @workflow/vitest plugin, in a *.integration.test.ts file.
import { resumeHook, start } from "workflow/api";
import { waitForHook } from "@workflow/vitest";

const run = await start(fulfilOrder, [orderId]);
await waitForHook(run, { token: `approve:${orderId}` });
await resumeHook(`approve:${orderId}`, { approved: false });
expect(await run.returnValue).toEqual({ status: "refused" });
```

```ts
// features/products/api/__tests__/products.service.test.ts
// A service test on a fake exists only for a branch that no entry-point test reaches: a failure that the repo
// raises, a race that the fake stages, a service that no entry point exposes yet.
// The service's own branch: it maps the repo's answer to the outcome. Use the smallest fake that the branch needs.
const svc = makeProductsService({ repo: { ...reads, softDeleteProduct: async () => "p1" } });
expect(await svc.deleteProduct("p1", STORE_ID)).toEqual({ status: "deleted" });

// Never assert behavior that lives in the fake: a fake that filters deleted rows itself stays green when the real
// repo forgets its isNull(deletedAt) filter. The filter is a repo behavior, and the repo test proves it on PGlite.
// A stateful fake exists only when two service tests share it. It lives in __fixtures__/ (web-structure), and a
// contract test runs the same assertions on the fake and on the real repo on PGlite.
```

### The statement budget

```ts
// features/carts/api/__tests__/carts.router.test.ts
// Each entry-point call has one budget, on its widest path: the input that reads or writes the most row sets, so an
// N+1 on any path shows in the count. It runs at the entry-point layer on the real database, never on a fake.
// A second input shape of the same call gets no budget, and a repo or service test holds none.
// The count is written before the code, from the statements that the task lists: the gate reads the membership (1),
// the update writes the cart's address and returns it (1), the review reads the cart's items (1).
statementCount.reset();
await caller.carts.submitAddress({ storeId, cartId, country: "KE" });
expect(statementCount()).toBe(3);
// When the count must rise, the task names the behavior that needs the new statement, and this comment names it too.
```

## Backend test setup

When you create or extend the test setup:

```ts
// vitest.config.ts: one backend project, in the node environment. `vitest --project backend` runs it.
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "backend",
          environment: "node",
          include: ["{features,channels,lib}/**/__tests__/**/*.test.ts"],
          // A workflow function runs in its own config with the workflow() plugin (Workflow docs, "Testing").
          exclude: [...configDefaults.exclude, "**/*.integration.test.ts"],
          setupFiles: ["./test/setup.backend.ts"],
        },
      },
    ],
  },
});
```

```ts
// test/setup.backend.ts
// The schema goes into PGlite through pushSchema of drizzle-kit/api, never through migration files: the FKs and the
// constraints are real, and no test depends on a drizzle/ folder.
const client = new PGlite();
export const db = drizzle(client, { schema, logger: countingLogger });
const { apply } = await pushSchema(schema, db);
await apply();

// A repo test runs in a transaction that rolls back, so the next test starts on an empty database.
export async function inRollback(run: (tx: Tx) => Promise<void>) {
  await db
    .transaction(async (tx) => {
      await run(tx);
      tx.rollback();
    })
    .catch((error) => {
      if (!(error instanceof TransactionRollbackError)) throw error;
    });
}
// A test that asserts across committed transactions runs on a clone of the empty database (PGlite .clone()).
```

```ts
// test/statement-counter.ts
// The Drizzle logger counts the statements: Drizzle calls logQuery once for each statement it sends.
// BEGIN, COMMIT and ROLLBACK do not reach the logger, so a budget lists only the statements of the call.
// beforeEach calls statementCount.reset().
import type { Logger } from "drizzle-orm/logger";

let count = 0;

export const countingLogger: Logger = {
  logQuery() {
    count += 1;
  },
};

export function statementCount(): number {
  return count;
}
statementCount.reset = () => {
  count = 0;
};
```

```ts
// test/caller.ts
// Each router goes under its key of the app router, so a test calls a procedure by the path of the app
// (caller.orders.cancel). The type refuses a key that the app router does not have.
import type { AnyTRPCRouter, inferRouterInputs } from "@trpc/server";

import { createCallerFactory, createTRPCRouter } from "<scope>/trpc/init";

import type { AppRouter } from "@/lib/trpc/routers/_app";

type AppKey = keyof inferRouterInputs<AppRouter>;

/** The caller factory of a part of the app router. */
export function callerFactoryOf<
  Routers extends { [Key in keyof Routers]: Key extends AppKey ? AnyTRPCRouter : never },
>(routers: Routers) {
  return createCallerFactory(createTRPCRouter(routers));
}

// features/orders/api/__tests__/orders.router.test.ts
const createCaller = callerFactoryOf({ orders: ordersRouter });

// One test file imports the app router:
// lib/trpc/routers/__tests__/_app.test.ts, which proves that each feature router is mounted, with an
// `oxlint-disable-next-line nstack/restricted-syntax` comment on that import.
```

Dev dependencies: `vitest`, `@vitest/coverage-v8`, `@electric-sql/pglite`.
