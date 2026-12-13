---
name: trpc-backend-standards
description: Layered backend architecture — entry points (tRPC router, MCP tool, eve agent tool, durable workflow) → service → repository → Drizzle. Use when you write or review backend code — routers, MCP tools, eve agent tools, workflows, services, repositories, queries, transactions, errors and spans, or migrations.
---

# Backend Standards

Stack: **tRPC + Drizzle + Postgres**, in layers: entry point → service → repository → Drizzle. The entry points are a tRPC procedure, an MCP tool, an eve agent tool and a workflow step; the `backend-entry-points` skill holds the last three.

The `web-structure` skill places each file. `pnpm lint` checks many more rules than this skill holds: a rule that lint checks is not written here, and its lint message states it.

## Rules

Each example shows its rules as comments. A comment is a rule.

### One file, one concern

```ts
// api/publish-draft.service.ts
/** Publishes a complete draft as a product, in one transaction. */
// Steps that must succeed together are one concern: the sentence names their outcome, never the steps
// (never "Copies the draft into a product and marks it published.").
// A task that adds a second concern to a file adds a file, with its own sentence.

// db/orders.repo.ts
/** Owns the order rows. */
// A repo's sentence names its row set, never its verbs (never "Reads and writes the order rows.").

/** Lists the fields an update changed, for the receipt. */
// A helper module is one computation.
```

### The layers

```ts
// db/invites.repo.ts
/** Owns the invite rows. */
// A repo reads and writes rows and maps them to domain shapes. It takes the db or tx handle as an argument.
// No business logic, no validation, no call to an outside service.
export function makeInvitesRepo(db: Db | Tx) {
  const create = (row: typeof invites.$inferInsert) =>
    db.insert(invites).values(row).returning({ id: invites.id });

  return { create };
}

// api/invite-member.service.ts
/** Invites a person to the store by email. */
// A service owns the business logic and the transaction boundaries, and returns each failure it expects.
// It takes every dependency as an argument (the repo, the clock, the id source, each outside client), never a
// module singleton: a test passes a fake repo and a fixed clock.
// It never validates the input again: the entry point did.
export function makeInviteMemberService(deps: { repo: InvitesRepo; now: () => Date; uuid: () => string }) {
  async function invite(email: string) {
    return deps.repo.create({ id: deps.uuid(), email, createdAt: deps.now() });
  }

  return { invite };
}

// api/invites.router.ts
// The entry point is the composition root: it builds the real repo and the real service, and calls exactly one
// service method. It builds the repo only to hand it to the service: it calls no repo method and holds no logic.
export const invitesRouter = createTRPCRouter({
  invite: orgProcedure
    .input(z.object({ email: z.email() }))
    .mutation(({ ctx, input }) =>
      makeInviteMemberService({ repo: makeInvitesRepo(ctx.db), now: () => new Date(), uuid: () => crypto.randomUUID() })
        .invite(input.email),
    ),
});
```

### Auth

```ts
// packages/trpc/src/init.ts
// Auth lives in composed base procedures, never in a procedure body: publicProcedure → protectedProcedure →
// orgProcedure. Each scoped procedure adds one check, and a feature router picks the base procedure it needs.
// A base check runs one time for each request: the context keeps the promise of each read (session, role), and each
// procedure of a batch awaits the same promise. A test context with no `shared` shares nothing, so each call
// reads alone and keeps its statement budget.
async function requireSession({ ctx, next }: MiddlewareArgs) {
  const session = await (ctx.shared.session ??= readSession(ctx));
  if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
  return next({ ctx: { session } });
}
export const protectedProcedure = baseProcedure.use(requireSession);

// Each entry point asks one coarse question: "does this principal hold this permission?" (a base procedure, the
// auth of the MCP endpoint, the caller helper of an eve tool). A row check ("may this person see this order?") is
// the service's, because the service loads the row.
```

### Transactions

```ts
// api/cancel-order.service.ts
/** Cancels an order, with its stock released, in one transaction. */
// The service opens a transaction through a `write` dependency, and it imports no Drizzle type.
// Its test passes `write: (run) => run(fakeRepo)`.
export function makeCancelOrderService(deps: {
  write: <T>(run: (repo: OrdersRepo) => Promise<T>) => Promise<T>;
  email: EmailClient;
}) {
  async function cancelOrder(orderId: string, storeId: string) {
    async function cancelAndRelease(repo: OrdersRepo) {
      const [cancelled] = await repo.cancelOrder(orderId, storeId);
      if (!cancelled) return null;
      await repo.releaseStock(orderId);
      return cancelled;
    }

    const order = await deps.write(cancelAndRelease);
    if (!order) return { status: "notFound" as const, message: "This order is not in the store. Refresh the list." };
    await deps.email.send({ to: order.customerEmail, template: "order-cancelled", data: { orderId } });
    return { status: "cancelled" as const };
  }

  return { cancelOrder };
}

// api/orders.router.ts
// The composition root binds `write` to db.transaction, one time. That binding is the only transaction code of an
// entry point.
cancel: orgProcedure.input(cancelOrderInput).mutation(({ ctx, input }) =>
  orThrow(makeCancelOrderService({
    write: (run) => ctx.db.transaction((tx) => run(makeOrdersRepo(tx))),
    email,
  }).cancelOrder(input.orderId, ctx.storeId)),
),

// api/place-order.service.ts
// A send that must not be lost after the commit writes an outbox row in the same transaction as the business
// writes. The same change adds the workflow step that sends the row and marks it sent: a row with no sender sends
// nothing.
async function placeAndRecord(repo: OrdersRepo) {
  const [order] = await repo.insertOrder(draft);
  await repo.insertOutboxRow({ topic: "order-confirmation", orderId: order.id });
  return order;
}
const order = await deps.write(placeAndRecord);
```

### Queries

```ts
// One relational query (or one join) returns the rows with their joined rows: Drizzle sends one statement for it.
const rows = await db.query.orders.findMany({
  columns: { id: true, number: true },
  with: { items: { columns: { sku: true, quantity: true } } },
  limit: 20,
});

// No statement that the behavior does not need: a read whose rows another statement of the call returned, a
// re-read after a write that .returning() answers, a count beside the list it counts, a gate query that the caller
// already ran. On a remote database each one is a round trip that the person waits for.
const [cancelled] = await db
  .update(orders)
  .set({ status: "cancelled" })
  .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)))
  .returning({ id: orders.id, status: orders.status });
```

### Errors and spans

```ts
// api/cancel-order.service.ts
// An expected failure is a returned value, never a throw: { status: "notFound" | "forbidden" | "refused" | "invalid",
// message, field? }, where field names the form field. The message says what happened and what to do next, and
// states only what the server checked.
const order = await deps.repo.findOrder(orderId, storeId);
if (!order) return { status: "notFound" as const, message: "This order is not in the store. Refresh the list." };
// A failure that nobody expects (a lost connection, a bug) is a throw. It flows up: repo → service → entry →
// spanAndReport, or the retry of a workflow step.

// A slow step, or a call to an outside service that does not go through fetch, gets its own span.
// A repo call gets none: the span of the procedure holds it, and the statement budget counts its queries.
// (The OpenTelemetry registry lists an instrumentation for pg and none for postgres.js.)
await withSpan("orders.cancel: refund the payment", () => deps.payments.refund(order.paymentId));

// api/orders.router.ts
// A mutation hands a returned failure to the client through orThrow: it leaves as a TRPCError with its message.
// A new status is one line of FAILURE_CODE, and the typecheck refuses an orThrow of a status with no line.
cancel: orgProcedure.input(cancelOrderInput).mutation(({ ctx, input }) =>
  orThrow(makeCancelOrderService(deps(ctx)).cancelOrder(input.orderId, ctx.storeId)),
),

// packages/trpc/src/init.ts
// One requestId for each request. The context reads nothing: the session read is a promise that a middleware
// awaits, so no failure comes before the base middleware.
export const createTRPCContext = cache(async () => makeContext(await headers()));

const t = initTRPC.context<Context>().create({
  // An INTERNAL_SERVER_ERROR answers one fixed sentence, never the driver's text (tRPC sends the message of each
  // error to the client). No data.stack, and data.requestId always. A test proves it through fetchRequestHandler.
  errorFormatter: formatFailure,
});

// packages/trpc/src/span-and-report.ts
// spanAndReport is the first middleware of every procedure (baseProcedure = t.procedure.use(spanAndReport)), and it
// makes one span for each procedure. It sees each call on both paths, the route handler and the prefetch of a Server
// Component, so the route handler sets no onError: that would report the same error a second time.
// Only an INTERNAL_SERVER_ERROR is reported and fails the span: an expected failure is an answer.
async function runProcedure(span: Span) {
  const result = await call.next();
  if (!result.ok && result.error.code === "INTERNAL_SERVER_ERROR") {
    const error = result.error.cause ?? result.error;
    failSpan(span, error);
    reportError(error, { requestId: call.ctx.requestId, path: call.path });
  }
  return result;
}
return withSpan(`trpc ${call.path}`, runProcedure, attributes); // trpc.path, trpc.type, app.request_id

// instrumentation.ts of each app: the errors that no procedure sees (a Server Component, a Route Handler, a Server
// Action). Each report carries the digest: the error page shows it, so a person finds the report by it.
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : undefined;
  reportError(error, { path: request.path, route: context.routePath, kind: context.routeType, digest });
};
```

### Control flow

```ts
// Share a prologue through a function that returns a value the caller checks, never through one that takes the
// rest of the method as a callback: the caller then reads from the top to the bottom, one step and one check at a time.
async function loadOwnedOrder(id: string, storeId: string) {
  const order = await repo.getById(id);
  return order?.storeId === storeId
    ? { success: true as const, data: order }
    : { success: false as const, error: notFound("Order") };
}

async function cancelOrder(id: string, storeId: string) {
  const owned = await loadOwnedOrder(id, storeId);
  if (!owned.success) return owned;

  const current = owned.data.status;
  if (!isValidTransition(current, "cancelled")) return failed(cannotTransition(current, "cancelled"));
  return written(await repo.setStatus(id, "cancelled"));
}
```

### Names, not bodies

```ts
// An object literal of more than a few lines is a named constant above the call, so the call reads as one line.
const DELETE_PRODUCT_CONFIG = {
  title: "Take one product out of the catalog",
  description: "Delete one product this store sells. …",
  inputSchema: deleteProductInput,
  outputSchema: deleteProductResult,
  annotations: { readOnlyHint: false, destructiveHint: true },
};

register("delete_product", DELETE_PRODUCT_CONFIG, deleteProduct);
```

### Schema, migrations and types

```ts
// db/schema/<domain>.ts of an app, for a table that only this app uses
// Each private table takes the app's prefix through pgTableCreator, and the app's drizzle.config.ts sets
// tablesFilter: ["<app>_*"] and migrations: { schema: "drizzle_<app>" }: the apps share one database, and the
// drizzle-kit of each app sees only its own tables and its own journal.
// A private table has no FK to the table of another app: when a second app needs the table, it moves to packages/db.
const createTable = pgTableCreator((name) => `<app>_${name}`);

// Each migration comes from db:generate. Custom SQL (DDL that drizzle-kit cannot express, a data fix) goes through
// `drizzle-kit generate --custom`, never through a file made by hand.

// Row types come from the schema and API types from the router: never a row type or a payload interface by hand.
export type Order = typeof orders.$inferSelect;
type GetOrder = inferRouterOutputs<AppRouter>["orders"]["get"];
```

### Reuse

- Reuse existing code only when it follows these rules. When it does not, refactor it: never copy it.
