import { env } from "cloudflare:workers"
import { Effect, Layer } from "effect"
import { Hono } from "hono"
import { withAuth, withSession } from "../src/server/auth"
import { Db } from "../src/server/Db"
import { type AppEnv, withRuntime } from "../src/server/runtime"

// The database of a backend test: the PGlite server, through the database binding.
export const TestDb = Db.layer(env.HYPERDRIVE.connectionString)

// The Worker of a backend test: the session check, then `c.var.run` on the layer of the test.
export const testApp = <R>() =>
  Effect.map(Effect.context<R>(), (context) =>
    new Hono<AppEnv<R>>().use(withAuth).use(withSession).use(withRuntime(() => Layer.succeedContext(context))))
