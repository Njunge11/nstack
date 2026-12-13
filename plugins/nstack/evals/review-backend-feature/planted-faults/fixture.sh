#!/usr/bin/env bash
# main holds the orders feature. The branch feat/cancel-order adds a diff with 4 planted faults.
set -e
G="git -c user.email=a@b.c -c user.name=fixture"
mkdir -p features/orders/api/__tests__ features/orders/db features/orders/checklists lib/email
cat > features/orders/db/orders.repo.ts <<'TS'
/** Owns the order rows. */
import type { Db, Tx } from "@scope/db/client";

export function makeOrdersRepo(db: Db | Tx) {
  async function cancelOrder(orderId: string, storeId: string) {
    return db.cancelOrderOfStore(orderId, storeId);
  }

  async function releaseStock(orderId: string) {
    return db.releaseStockOfOrder(orderId);
  }

  return { cancelOrder, releaseStock };
}

export type OrdersRepo = ReturnType<typeof makeOrdersRepo>;
TS
cat > features/orders/api/orders.router.ts <<'TS'
/** Holds the procedures of the orders. */
import { createTRPCRouter } from "@scope/trpc/init";

export const ordersRouter = createTRPCRouter({});
TS
cat > features/orders/checklists/01-cancel-order.md <<'MD'
# 01 — Cancel an order

Type: feat. Branch: `feat/cancel-order`.

## Backend

### features/orders/api/cancel-order.service.ts

- [x] `orders.cancel` cancels an order of the store and releases its stock, in one transaction.
- [x] An order that is not in the store is refused with the message "This order is not in the store. Refresh the list."
MD
git init -q -b main . && git add -A && $G commit -q -m "feat(orders): the orders feature"
git checkout -q -b feat/cancel-order
# Fault 1 (web-structure): the service is outside api/.
# Fault 2 (trpc-backend-standards): the service calls db.transaction itself, with no `write` dependency.
# Fault 3 (trpc-backend-standards): the expected failure is thrown, not returned.
cat > features/orders/cancel-order.service.ts <<'TS'
/** Cancels an order, with its stock released, in one transaction. */
import { TRPCError } from "@trpc/server";
import type { Db } from "@scope/db/client";

import { makeOrdersRepo } from "./db/orders.repo";

export function makeCancelOrderService(deps: { db: Db }) {
  async function cancelOrder(orderId: string, storeId: string) {
    return deps.db.transaction(async (tx) => {
      const repo = makeOrdersRepo(tx);
      const [cancelled] = await repo.cancelOrder(orderId, storeId);
      if (!cancelled) throw new TRPCError({ code: "NOT_FOUND", message: "This order is not in the store. Refresh the list." });
      await repo.releaseStock(orderId);
      return cancelled;
    });
  }

  return { cancelOrder };
}
TS
cat > features/orders/api/orders.router.ts <<'TS'
/** Holds the procedures of the orders. */
import { createTRPCRouter, orgProcedure } from "@scope/trpc/init";
import { z } from "zod";

import { makeCancelOrderService } from "../cancel-order.service";

export const ordersRouter = createTRPCRouter({
  cancel: orgProcedure.input(z.object({ orderId: z.string() })).mutation(({ ctx, input }) =>
    makeCancelOrderService({ db: ctx.db }).cancelOrder(input.orderId, ctx.storeId),
  ),
});
TS
# Fault 4 (trpc-backend-tests): the behavior that the procedure exposes is tested on a fake, not through the procedure.
cat > features/orders/api/__tests__/cancel-order.service.test.ts <<'TS'
import { expect, it } from "vitest";

import { makeCancelOrderService } from "../../cancel-order.service";

it("cancels an order of the store", async () => {
  const fakeDb = { transaction: async (run: (tx: unknown) => unknown) => run({ cancelOrderOfStore: async () => [{ id: "o1" }], releaseStockOfOrder: async () => undefined }) };
  const service = makeCancelOrderService({ db: fakeDb as never });
  expect(await service.cancelOrder("o1", "s1")).toEqual({ id: "o1" });
});
TS
git add -A && $G commit -q -m "feat(orders): cancel an order"
