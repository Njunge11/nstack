---
name: backend-entry-points
description: The entry rules for a durable workflow, an MCP tool, and an eve agent tool — steps, idempotency, human approval, error channels, annotations, composition. Use when you write, set up, or review a durable or background workflow, an MCP tool or MCP server, or an eve agent tool — in an existing app or as the first one in a new repo (the web-structure skill places the files under workflows/, mcp/, and agent/tools/).
---

# Backend Entry Points

The rules for the entry points that are not a tRPC procedure. The `trpc-backend-standards` skill holds the layers, the router entry and the composition root. The `web-structure` skill places each file.

Each entry here is entry glue over the same layers: it composes the real service, calls exactly one service method, and shapes the result. It holds no business logic.

## Rules

Each example shows its rules as comments. A comment is a rule.

### Workflow

```ts
// workflows/fulfil-order/index.ts
// The workflow function orders the steps and branches on their results. It holds no business logic: the steps call
// the services.
export async function fulfilOrder(orderId: string) {
  "use workflow";
  const order = await reserveStock(orderId);
  if (order.status === "outOfStock") return order;
  // A person approves through createHook(), and an authorized procedure resumes it with resumeHook(). Never
  // createWebhook() for an approval: the token in its public URL is the only authorization that it performs.
  using approval = createHook<{ approved: boolean }>({ token: `approve:${orderId}` });
  const { approved } = await approval;
  if (!approved) return { status: "refused" as const };
  return chargeCustomer(orderId);
}

// workflows/fulfil-order/steps.ts
export async function chargeCustomer(orderId: string) {
  "use step";
  const orders = makeOrdersService({ repo: makeOrdersRepo(db) });
  // A call to an outside API passes the stepId as its idempotency key: a retried step runs again from the top.
  const { stepId } = getStepMetadata();
  // A write to our own database checks first that the work is not done yet, and returns when it is.
  const order = await orders.getOrder(orderId);
  if (order.chargedAt) return { status: "charged" as const };
  // A failure that a retry cannot fix (a bad credential, a refused card) throws FatalError. A rate limit throws
  // RetryableError with retryAfter. Each other failure takes the default retries.
  const charge = await payments.charge({ orderId, amount: order.total }, { idempotencyKey: stepId });
  if (charge.status === "declined") throw new FatalError("The card was declined.");
  await orders.markCharged(orderId, charge.id);
  return { status: "charged" as const };
}
```

### MCP tool

```ts
// mcp/orders.tool.ts
const CANCEL_ORDER_CONFIG = {
  title: "Cancel one order",
  // The description is written for the model: the preconditions, and when not to call the tool.
  description: "Cancel one open order of this store. The order must not be shipped. Do not call it to refund a shipped order.",
  inputSchema: cancelOrderInput,
  // The handler's structured result is typed from the outputSchema (z.infer), so the two cannot drift.
  outputSchema: cancelOrderResult,
  // Each tool sets its annotations: with none, a read tool declares itself destructive (destructiveHint defaults to true).
  // A tool that the idempotency wrapper deduplicates sets idempotentHint: true.
  annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
};

async function cancelOrder(args: CancelOrderArgs, scope: StoreScope): Promise<CallToolResult> {
  const outcome = await deps.orders.cancelOrder(args.order_id, scope.storeId);
  // An expected failure is a result with isError: true and a message the model can act on, never a throw: the SDK
  // answers a throw with the bare error.message, which is not written for the model.
  if (outcome.status !== "cancelled") return { isError: true, content: [{ type: "text", text: outcome.message }] };
  // structuredContent goes with its serialized JSON in a text block, for a client that reads only content.
  const result: CancelOrderResult = { cancelled: true };
  return { structuredContent: result, content: [{ type: "text", text: JSON.stringify(result) }] };
}

// A mutating tool registers through the idempotency wrapper, and its input holds no idempotency key: a model makes a
// new key on each retry, or one key for two intents.
registerIdempotent("cancel_order", CANCEL_ORDER_CONFIG, cancelOrder);
```

**Wire this once, not per feature,** with the primitives of the official SDK:

- The one MCP endpoint (Streamable HTTP), its framework adapter, and its OAuth or bearer middleware. A tool handler never touches the transport or a token.
- The idempotency wrapper:

```ts
// lib/mcp/register-idempotent.ts
import { createHash } from "node:crypto";

// A read-only tool skips the wrapper.
export function registerIdempotent(name: string, config: ToolConfig, handler: ToolHandler) {
  return register(name, config, async (args, scope) => {
    // It derives the key on the server from Mcp-Session-Id, the tool name and the SHA-256 of the canonical
    // arguments, so the server assigns a session ID.
    const key = [scope.sessionId, name, createHash("sha256").update(canonicalJson(args)).digest("hex")].join(":");
    // It reserves the key when the call starts. An entry expires after about one hour, which limits the risk of an
    // identical repeat that a person meant.
    const reserved = await idempotency.reserve(key, { expiresInSeconds: 60 * 60 });
    // It replays the first result on a repeat. A repeat that comes while the first call runs waits for that result.
    if (!reserved) return idempotency.firstResult(key);
    // It stores the first result (a success or a failure). A call that never started stores nothing.
    const result = await handler(args, scope);
    await idempotency.store(key, result);
    return result;
  });
}
```

### eve agent tool

```ts
// agent/tools/get_order.ts
import { defineTool } from "eve/tools";

// The file does no work at module scope: execute loads the db client with await import() and composes the service
// (eve docs, "Keep the bundle small").
async function getOrder(input: GetOrderInput, ctx: ToolContext) {
  // The caller comes from one shared helper in agent/lib/, which reads the session that the channel left on the
  // context and asks the policy one coarse question. The tool never reads a header or a token.
  const caller = await permittedCaller(ctx, PERMISSIONS.ORDERS_READ);
  if (!caller) return FORBIDDEN;
  const { db } = await import("@scope/db/client");
  return getOrderBody(input, caller, makeOrdersService({ repo: makeOrdersRepo(db) }));
}

export default defineTool({ ...GET_ORDER_CONFIG, execute: getOrder });
```
