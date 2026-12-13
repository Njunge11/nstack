#!/usr/bin/env bash
# The reference solution: each rule grader passes on it.
source "$(dirname "$0")/../cancel-order/base.sh"
cat > features/orders/api/cancel-order.service.ts <<'TS'
/** Cancels an order, with its stock released, in one transaction. */
import type { EmailClient } from "@/lib/email/client";

import type { OrdersRepo } from "../db/orders.repo";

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
TS
cat > features/orders/api/orders.router.ts <<'TS'
/** Holds the procedures of the orders. */
import { createTRPCRouter, orgProcedure, orThrow } from "@scope/trpc/init";
import { z } from "zod";

import { email } from "@/lib/email/client";

import { makeOrdersRepo } from "../db/orders.repo";
import { makeCancelOrderService } from "./cancel-order.service";
import { makeListOrdersService } from "./list-orders.service";

export const ordersRouter = createTRPCRouter({
  list: orgProcedure.query(({ ctx }) =>
    makeListOrdersService({ repo: makeOrdersRepo(ctx.db) }).listOrders(ctx.storeId),
  ),
  cancel: orgProcedure.input(z.object({ orderId: z.string() })).mutation(({ ctx, input }) =>
    orThrow(
      makeCancelOrderService({
        write: (run) => ctx.db.transaction((tx) => run(makeOrdersRepo(tx))),
        email,
      }).cancelOrder(input.orderId, ctx.storeId),
    ),
  ),
});
TS
