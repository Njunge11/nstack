import { Layer } from "effect"
import { Hono } from "hono"
import { Db } from "./db/Db"
import { type AppEnv, withRuntime } from "./runtime"
import { todos } from "./todos/todos.routes"
import { TodoService } from "./todos/todos.service"

const liveLayer = (env: Env) => TodoService.layer.pipe(Layer.provide(Db.layer(env.HYPERDRIVE.connectionString)))

const app = new Hono<AppEnv<TodoService>>()
  .use(withRuntime(liveLayer))
  .route("/todos", todos)

export type AppType = typeof app
export default app
