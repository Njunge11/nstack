import * as CloudflareTracer from "@effect/platform-cloudflare/CloudflareTracer"
import { Layer } from "effect"
import { Hono } from "hono"
import { Db } from "./db/Db"
import { type AppEnv, withRuntime } from "./runtime"

// Each service layer of the app goes in this list.
const services = Layer.mergeAll(Layer.empty)

// The official tracer sends each Effect span to the trace store of Cloudflare:
// the Local Explorer of `wrangler dev`, and the dashboard after a deploy.
const liveLayer = (env: Env) =>
  services.pipe(
    Layer.provide(Db.layer(env.HYPERDRIVE.connectionString)),
    Layer.provideMerge(CloudflareTracer.layer)
  )

// Each feature is added with `.route("/path", feature)`.
const app = new Hono<AppEnv<never>>().use(withRuntime(liveLayer))

export type AppType = typeof app
export default app
