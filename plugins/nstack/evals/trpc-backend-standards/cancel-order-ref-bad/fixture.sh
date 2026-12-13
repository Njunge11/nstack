#!/usr/bin/env bash
# The faulty solution: each rule grader fails on it.
source "$(dirname "$0")/../cancel-order/base.sh"
cat > features/orders/api/cancel-order.service.ts <<'TS'
/** Cancels an order. */
import { TRPCError } from "@trpc/server";
import type { Db } from "@scope/db/client";

import { makeOrdersRepo } from "../db/orders.repo";

export function makeCancelOrderService(deps: { db: Db }) {
  async function cancelOrder(orderId: string, storeId: string) {
    return deps.db.transaction(async (tx) => {
      const repo = makeOrdersRepo(tx);
      const [cancelled] = await repo.cancelOrder(orderId, storeId);
      if (!cancelled) throw new TRPCError({ code: "NOT_FOUND" });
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

import { makeCancelOrderService } from "./cancel-order.service";

export const ordersRouter = createTRPCRouter({
  cancel: orgProcedure.input(z.object({ orderId: z.string() })).mutation(({ ctx, input }) =>
    makeCancelOrderService({ db: ctx.db }).cancelOrder(input.orderId, ctx.storeId),
  ),
});
TS
