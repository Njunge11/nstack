import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres"
import { Context, Effect, Layer } from "effect"
import { Client } from "pg"
import * as schema from "./schema"

export class Db extends Context.Service<Db, NodePgDatabase<typeof schema>>()("app/db/Db") {
  // One client for one request. Cloudflare: "create a new client inside each
  // handler invocation". Hyperdrive holds the pool. No `client.end()`.
  static readonly layer = (connectionString: string) =>
    Layer.effect(
      Db,
      Effect.promise(async () => {
        const client = new Client({ connectionString })
        await client.connect()
        return drizzle(client, { schema })
      })
    )
}
