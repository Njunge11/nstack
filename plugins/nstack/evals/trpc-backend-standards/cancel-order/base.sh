#!/usr/bin/env bash
# The repo that the task starts in. The two answer cases use this file too.
set -e
mkdir -p features/orders/api features/orders/db lib/trpc lib/email
cat > features/orders/db/orders.repo.ts <<'TS'
/** Owns the order rows. */
import type { Db, Tx } from "@scope/db/client";

export function makeOrdersRepo(db: Db | Tx) {
  async function listOrders(storeId: string) {
    return db.query.orders.findMany({ where: { storeId }, columns: { id: true, number: true, status: true } });
  }

  /** Sets the order to cancelled. Returns no row when the order is not in the store. */
  async function cancelOrder(orderId: string, storeId: string) {
    return db.cancelOrderOfStore(orderId, storeId);
  }

  async function releaseStock(orderId: string) {
    return db.releaseStockOfOrder(orderId);
  }

  return { listOrders, cancelOrder, releaseStock };
}

export type OrdersRepo = ReturnType<typeof makeOrdersRepo>;
TS
cat > features/orders/api/list-orders.service.ts <<'TS'
/** Lists the orders of a store. */
import type { OrdersRepo } from "../db/orders.repo";

export function makeListOrdersService(deps: { repo: OrdersRepo }) {
  async function listOrders(storeId: string) {
    return deps.repo.listOrders(storeId);
  }

  return { listOrders };
}
TS
cat > features/orders/api/orders.router.ts <<'TS'
/** Holds the procedures of the orders. */
import { createTRPCRouter, orgProcedure } from "@scope/trpc/init";

import { makeOrdersRepo } from "../db/orders.repo";
import { makeListOrdersService } from "./list-orders.service";

export const ordersRouter = createTRPCRouter({
  list: orgProcedure.query(({ ctx }) =>
    makeListOrdersService({ repo: makeOrdersRepo(ctx.db) }).listOrders(ctx.storeId),
  ),
});
TS
cat > lib/email/client.ts <<'TS'
/** Sends the emails of the app. */
export type EmailClient = { send: (email: { to: string; template: string; data: Record<string, string> }) => Promise<void> };
export declare const email: EmailClient;
TS
cat > lib/trpc/README.md <<'MD'
`@scope/trpc/init` exports `createTRPCRouter`, `orgProcedure` (its context has `db` and `storeId`) and `orThrow`.
`@scope/db/client` exports the types `Db` and `Tx`. `ctx.db.transaction((tx) => ...)` opens a transaction.
MD
git init -q . && git add -A && git -c user.email=a@b.c -c user.name=fixture commit -q -m "fixture" 
