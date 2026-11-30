import * as CloudflareTracer from "@effect/platform-cloudflare/CloudflareTracer"
import { Layer } from "effect"
import { Hono } from "hono"
import { Db } from "./db/Db"
import { type AppEnv, withRuntime } from "./runtime"
import { todos } from "./todos/todos.routes"
import { TodoService } from "./todos/todos.service"

// The official tracer sends each Effect span to the trace store of Cloudflare:
// the Local Explorer of `wrangler dev`, and the dashboard after a deploy.
const liveLayer = (env: Env) =>
  TodoService.layer.pipe(
    Layer.provide(Db.layer(env.HYPERDRIVE.connectionString)),
    Layer.provideMerge(CloudflareTracer.layer)
  )

const app = new Hono<AppEnv<TodoService>>()
  .use(withRuntime(liveLayer))
  .route("/todos", todos)

export type AppType = typeof app
export default app
