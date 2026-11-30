import { PgClient } from "@effect/sql-pg"
import * as PgDrizzle from "drizzle-orm/effect-postgres"
import { Context, Effect, Layer, Redacted } from "effect"

const makeDb = PgDrizzle.makeWithDefaults()

export class Db extends Context.Service<Db, Effect.Success<typeof makeDb>>()("app/db/Db") {
  // One client for one request. Cloudflare: "create a new client inside each
  // handler invocation". Hyperdrive holds the pool.
  static readonly layer = (connectionString: string) =>
    Layer.effect(Db, makeDb).pipe(
      Layer.provide(
        PgClient.layer({
          url: Redacted.make(connectionString),
          maxConnections: 1
        })
      ),
      Layer.orDie
    )
}
