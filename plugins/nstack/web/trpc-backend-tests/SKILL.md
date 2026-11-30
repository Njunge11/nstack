---
name: trpc-backend-tests
description: The quality checklist for backend tests — what an ideal TDD test looks like and what to reject. Repos on PGlite; entry points (tRPC procedure, MCP tool, eve agent tool, route handler, workflow step and function) driven through their real interfaces on the real database, which is where a service's behavior is tested; a service test on a fake only for a branch no entry point reaches; one statement budget per entry-point call. Use when writing, reviewing, or planning backend tests, or creating the backend test setup (Vitest + PGlite). Keeps tests asserting observable behavior so the tests survive refactors.
---

# Backend Tests

## Gates

Run before a commit. Paste the output in the proof.

1. `pnpm lint` exits `0` in the app root. It proves every Review item that ends with `Gate:`; walk the other items by hand.
2. `pnpm test:changed` exits `0` in the repo root, before the push. It runs the tests that the changes since `origin/main` reach (Vitest `--changed`): a test runs when it imports a changed file. The script of a package is `vitest run --changed origin/main --passWithNoTests`. The CI run of the pushed commit runs each test.

## Review checklist

Reject the test if any item is true. This list judges each test's quality, not the suite's breadth — coverage is the implementation checklist's job: its task list states which behaviors need tests.

1. The test asserts that an **internal function was called** instead of observable behavior. Observable behavior is the response (success or thrown error), the DB state after the call, or a side effect. A side effect on an external system (item 6's fakes) is observed through the fake's record — assert its exact contents (`fakePayments.charges`), never through `toHaveBeenCalled` spy assertions. Gate: `pnpm lint`, rule `nstack/restricted-syntax (trpc-backend-tests 1)`.
2. The test is at the **wrong layer**. Each layer has one test setup: a repo runs on PGlite with the real schema; a service's behavior is tested through the entry point that exposes it, and only a branch no entry point reaches runs the service on an in-memory fake (item 16); an entry point is driven through its real interface — a tRPC procedure via `createCaller`, an MCP tool via its registered handler, an eve agent tool through the service it calls (the tool body is entry glue, `backend-entry-points`; no agent writes an eval), a route handler via a real request, a workflow step as a plain function with injected dependencies, a workflow function through the `@workflow/vitest` plugin, which runs it in-process with its real steps.
3. The test does not have explicit **setup, invocation, or specific assertions**. Examples: no assertions, or a `toBeDefined()`-grade assertion where an exact value is knowable. Gate for the `toBeDefined` case: `pnpm lint`, rule `nstack/restricted-syntax (trpc-backend-tests 3)`; walk the rest by hand.
4. The test's expected values are **not computed by hand from the spec**: they are pasted from the implementation's output, or they restate the implementation's formula in the assertion.
5. The test is **non-deterministic**: it reads the clock or randomness directly instead of the injected `now()` / `uuid()`. Gate: `pnpm lint`, rule `nstack/restricted-syntax (trpc-backend-tests 5)`.
6. The test mocks **our own** repos or services. You may mock only systems outside ours (payments, email, OAuth). Gate: `pnpm lint`, rule `nstack/restricted-syntax (trpc-backend-tests 6)`.
7. The test **shares state** with other tests: no rollback transaction (repo) or no fresh fake (service).
8. The test fails the **rewrite litmus**: the test breaks if a developer rewrites the implementation (ORM → raw SQL, service restructured, auth strategy swapped).
9. The test **reads poorly**: the name does not state the action and the expected outcome, or the body contains logic (loops, conditionals). Duplication between tests is acceptable when it helps clarity. Gate for the logic-in-the-body clause: `pnpm lint`, rule `nstack/restricted-syntax (trpc-backend-tests 9)`; walk the rest by hand.
10. The test is in the **wrong file**: the file mixes layers, or the file is not named after the source file it tests (`<source-file>.test.ts` — so `users.repo.test.ts`, `users.service.test.ts`, `users.router.test.ts`, `create-product-draft.tool.test.ts`).
11. The test verifies **more than one specified behavior**. One behavior per test; a task with several behaviors gets several tests.
12. The test targets **code that is not ours or has no behavior of its own**: a third-party library's correctness (Zod parsing, Drizzle SQL generation), a trivial pass-through, or a private helper already covered through its public API.
13. The test asserts **behavior that lives in the fake**, not in the code under test: the fake re-implements production logic (filtering, stamping, ordering), and the assertion observes that logic. A stateful fake lives in `<source>.repo.fake.ts` beside the real repo, with a contract test that proves it against the real implementation — never inline in one test file.
14. A **statement-budget test** runs through a fake repo or a mocked client instead of the real database, or asserts a bound (`toBeLessThan`) where the exact count is knowable, or the count it asserts was read off the implementation instead of listed from the behavior (item 4), or it is a second budget for a call that has one: one entry-point call has one budget, on its widest path (the input that reads or writes the most row sets), and a repo or service test holds none. Gate for the `toBeLessThan` clause: `pnpm lint`, rule `nstack/restricted-syntax (trpc-backend-tests 14)`; walk the rest by hand.
15. The test asserts the **call trace** (`TRACE_LOG`): the printed `calling <name> to <purpose>` block, its lines or their order. The trace is a development aid a person reads; a test of it pins the call path, fails on every refactor, and catches no fault that the behavior tests and the statement budget miss.
16. The test drives a **service on a fake** for a behavior an entry point exposes. The entry-point test runs the real service on the real database, so the service test proves the same behavior a second time, against a fake that is code too (item 13), and the suite grows by a layer with no new fault caught. A service test exists only for a branch no entry-point test reaches: a failure the repo raises, a race the fake stages, a service no entry point exposes yet. It uses the smallest fake the branch needs; a stateful fake repo with a contract test exists only when two such tests share it.
17. The test, or a fixture, makes its caller from **the app router** instead of the routers that it calls (`callerFactoryOf`, **Router tests**). Such a test runs on each change of each feature. Gate: `pnpm lint`, rule `nstack/restricted-syntax (trpc-backend-tests 17)`.

## A test that fails on and off

Run the test file a maximum of 3 times to confirm it. Never loop a test run (`for i in $(seq 1 15); do vitest run …`): repetition costs minutes and finds no cause. After the third run, stop and report the test's name, the failure text, and how many of the 3 runs failed. The cause is in the test or in the code: state shared between tests, a clock or a random value read directly, or a promise nobody awaits. Find it by reading, with the Review checklist above.

## What not to do — and what to do instead

Each example shows one Review-checklist item above. Items without an example need none.

**Checklist item 1 — Do not assert an internal call. Do assert the outcome.**

```ts
// ❌ breaks on every refactor, proves nothing a user observes
expect(repo.createUser).toHaveBeenCalledWith({ name: "Acme" });

// ✅ the observable result
const user = await svc.registerUser({ name: "Acme", email: "a@example.com" });
expect(fakeRepo.users).toContainEqual(
  expect.objectContaining({ name: "Acme" }),
);
```

**Checklist item 1 — A thrown error is observable behavior too. Do assert the rejection, not only the happy path.**

```ts
// ✅ the denial is the outcome under test
const anon = createCaller(ctxFor(null));
await expect(anon.users.funnel({ period: "30d" })).rejects.toThrow(
  /unauthorized/,
);
```

**Checklist item 4 — Do not paste the implementation's output as the expected value. Do compute it by hand from the spec.**

```ts
// ❌ ran the code, copied what came out — the test now certifies whatever the code does
expect(invoice.total).toBe(1042.37);

// ❌ restates the implementation's formula — a shared misreading of the spec still passes
expect(invoice.total).toBe(FIXTURE.subtotal * 1.16);

// ✅ round input, expected value computed by hand from the spec (16% VAT)
const invoice = await svc.createInvoice({ subtotal: 100 });
expect(invoice.total).toBe(116);
```

**Checklist item 5 — Do not read the clock. Do inject it.**

```ts
// ❌ flaky at midnight, unfixable expected values
const svc = makeUsersService({ repo }); // service calls new Date() inside

// ✅ deterministic
const svc = makeUsersService({
  repo,
  now: () => FIXED_DATE,
  uuid: () => "id-1",
});
await svc.onboardUser({ userId: "u1" });
expect(fakeRepo.users).toContainEqual(
  expect.objectContaining({ onboardedAt: FIXED_DATE }),
);
```

**Checklist item 6 — Do not mock your own service in an entry-point test. Do drive the real entry.**

```ts
// ❌ tests the mock
vi.mock("../users.service");

// ✅ real router, real service, fake repo underneath
const caller = createCaller(ctxFor(session));
expect(await caller.users.funnel({ period: "30d" })).toMatchObject({
  signups: 1204,
});
```

**Checklist items 1 and 6 — A side effect on an external system is observable only in the fake's record. Do assert the record's exact contents.**

```ts
// ❌ asserts nothing about the charge — passes even if the service charged twice
const result = await svc.checkout({ cartId: "c1" });
expect(result.status).toBe("paid");

// ✅ the exact record catches a duplicate charge
await svc.checkout({ cartId: "c1" });
expect(fakePayments.charges).toEqual([{ amount: 116, cartId: "c1" }]);
```

**Checklist item 13 — Do not assert what the fake does. Do assert what the code under test does.**

```ts
// ❌ the fake filters deleted rows itself — the test stays green even when
// the real repo forgets its isNull(deletedAt) filter
const fakeRepo = {
  rows: [{ id: "p1", deletedAt: null as Date | null }],
  async softDeleteProduct(id: string) {
    const row = this.rows.find((r) => r.id === id);
    if (row) row.deletedAt = DELETED_AT;             // ← production logic
    return row?.id ?? null;
  },
  async getProduct(id: string) {
    const row = this.rows.find((r) => r.id === id);
    return row && !row.deletedAt ? toProduct(row) : null; // ← production logic
  },
};
await svc.deleteProduct("p1", STORE_ID);
expect((await svc.getProduct("p1", STORE_ID)).status).toBe("notFound");

// ✅ the service's own behavior: it maps the repo's answer to the outcome
const svc = makeProductsService({ repo: { ...reads, softDeleteProduct: async () => "p1" } });
expect(await svc.deleteProduct("p1", STORE_ID)).toEqual({ status: "deleted" });
// The filtering itself is a repo behavior. The repo test proves it on PGlite.
```

**Checklist item 12 — Do not test the library. Do test our rule, through our entry point.**

```ts
// ❌ tests Zod, not our code
expect(() => schema.parse({ email: 123 })).toThrow();

// ✅ our validation contract, driven through the real interface
await expect(caller.users.register({ email: "no-at-sign" })).rejects.toThrow(
  /invalid email/,
);
```

**Checklist item 14 — Statement budget. Count the statements the behavior needs, then assert that the call runs exactly that many.**

The budget is the one test that fails when a call grows a query nobody needs. It runs at the entry-point layer on the real database, with the counter that the "Statement counter" section below describes. One call has one budget, on its widest path: the input that reads or writes the most row sets, so an N+1 on any path shows up in the count. A second input shape of the same call gets no budget of its own; its behavior test covers it.

```ts
// ❌ a bound hides growth, and a fake counts nothing
expect(statementCount()).toBeLessThan(10);

// ✅ listed from the behavior: the gate reads the membership (1),
//    the update writes the cart's address and returns it (1), the review reads
//    the cart's items (1) — three statements, no more
statementCount.reset();
await caller.submitAddress({ storeId, cartId, country: "KE" });
expect(statementCount()).toBe(3);
```

The expected count is written before the code, from the statements the task lists (`trpc-backend-standards`, "Give every entry-point call a statement budget"). When the count must rise, the task names the behavior that needs the extra statement, and the test's comment names it too.

## Test setup

When you create or extend the test setup, the **Backend test setup** section below holds the Vitest config, the PGlite setup, the fake-repo contract tests, the `callerFactoryOf` helper, and the `@workflow/vitest` plugin.

## Backend test setup

Use one Vitest config, a `backend` project, and the node environment. Put the tests in each feature's `api/__tests__/` and `db/__tests__/`. Run the tests with `vitest --project backend`.

**One test file per source file, named after it** — `<source-file>.test.ts`. Never mix layers in one file. Each layer has its own setup (PGlite / fake repo / real entry interface). A mixed file mixes the setups together.

```ts
// vitest.config.ts — the backend project
{
  extends: true,
  test: {
    name: "backend",
    environment: "node",
    include: ["features/**/{api,db}/__tests__/**/*.test.ts"],
    setupFiles: ["./test/setup.backend.ts"],
  },
}
```

### Repo tests — PGlite

PGlite is real Postgres compiled to WASM, and it runs in-process. It does not need Docker.

- **Load the schema with `drizzle-kit push`, not migration files.** Push the imported schema objects into the PGlite instance at suite start (in `test/setup.backend.ts`). Then FKs and constraints are real, and the tests do not depend on any `drizzle/` folder.
- **Isolate with a rollback transaction** (~2–4 ms/test vs ~40–60 ms truncate-and-reseed):

```ts
await db.transaction(async (tx) => {
  const repo = makeUsersRepo(tx);
  const user = await repo.createUser({ name: "Acme", email: "a@example.com" });
  expect(await repo.getUserById(user.id)).toMatchObject({ name: "Acme" });
  throw ROLLBACK; // discard — next test starts clean
});
```

- When a test must actually commit (it asserts across committed transactions), snapshot the freshly-pushed empty DB once and restore per test instead.

#### Statement counter

A statement-budget test (`trpc-backend-tests` Review item 14) reads how many statements one call ran. Count them where every statement passes: the Drizzle `logger` option. Drizzle calls `logQuery` once per statement it sends, so a logger that increments a counter is exact and costs nothing.

```ts
// test/statement-counter.ts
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

Pass `countingLogger` to `drizzle(client, { logger: countingLogger })` when the test setup builds the PGlite db, and call `statementCount.reset()` in `beforeEach`. Statements inside a transaction count the same way. The transaction markers (`BEGIN`, `COMMIT`, `ROLLBACK`) do not pass through the logger, so a budget lists only the statements the call runs. Verified on drizzle-orm with the PGlite driver: two plain statements count 2; one statement inside a transaction counts 1, committed or rolled back.

### Service tests — fake repo

A service test exists only for a branch no entry-point test reaches (Review item 16). The rest of a service's behavior is tested through its entry point on the real database.

Use no DB. Assert the returned values and the data persisted to the fake.

A service that writes in a transaction takes a `write` dependency (`trpc-backend-standards`, Transactions). Its test passes `write: (run) => run(fakeRepo)`, so the steps run on the fake and the test needs no database handle.

A fake is code too. Give each fake repo a contract test. The contract test runs the same assertions against the fake and against the PGlite-backed real repo. Then the fake cannot drift from the behavior it substitutes for.

### Router tests — callerFactoryOf

A test file makes its caller from the feature routers that it calls, each under its key of the app router. So the test loads only those routers, and it calls a procedure by the path of the app (`caller.orders.cancel`). The helper is `test/caller.ts` of the app:

```ts
// test/caller.ts
import { createCallerFactory, createTRPCRouter } from "<scope>/trpc/init";

import type { AppRouter } from "@/lib/trpc/routers/_app";

/** Each feature router of the app, under its key of the app router. */
export type MountedRouters = AppRouter["_def"]["record"];

/** The caller factory of a part of the app router. The type refuses a router under a key that is not its key of the app router. */
export function callerFactoryOf<Key extends keyof MountedRouters>(
  routers: Pick<MountedRouters, Key>,
) {
  return createCallerFactory(createTRPCRouter(routers));
}
```

```ts
// features/orders/api/__tests__/orders.router.test.ts
const createCaller = callerFactoryOf({ orders: ordersRouter });
```

Then do these steps per test. Build a context with a test session. Call procedures. Assert the response or the thrown error.

Never make a caller from the app router (`createCallerFactory(appRouter)`), in a test or in a fixture: that test imports each feature of the app, so it runs on each change of each feature (`vitest --changed` runs a test when it imports a changed file). Measured on an app with 116 test files: a change of one feature ran 84 files before this rule and 10 after it. A fixture that returns a caller takes the routers from the test: `export function makeCallerFor<Key extends keyof MountedRouters>(routers: Pick<MountedRouters, Key>)` returns the `callerFor` of that test file. One test file imports the app router: `lib/trpc/routers/__tests__/_app.test.ts`, which proves that each feature router is mounted, with an `oxlint-disable-next-line nstack/restricted-syntax` comment on that import.

### Workflow tests — steps plain, workflows via @workflow/vitest

- A workflow step is a plain function: unit test it like any other function, with its dependencies injected. Without the workflow compiler, the `"use step"` directive is a no-op — no plugin, no config.
- A workflow function runs through the `@workflow/vitest` plugin. The plugin compiles the workflow directives and executes the workflow entirely in-process, with its real steps. `vi.mock()` does not work inside workflow functions — only inside step functions — so determinism comes from the dependencies the steps take injected.

```ts
// vitest config for workflow integration tests
import { workflow } from "@workflow/vitest";

export default defineConfig({
  plugins: [workflow()],
  test: {
    include: ["**/*.integration.test.ts"],
    testTimeout: 60_000,
  },
});
```

### Dev dependencies

```
vitest  @vitest/coverage-v8  @electric-sql/pglite
```

Add `@workflow/vitest` when the feature contains a workflow function.
