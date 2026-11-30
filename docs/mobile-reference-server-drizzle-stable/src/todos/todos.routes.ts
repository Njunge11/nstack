import { sValidator } from "@hono/standard-validator"
import { Effect, Schema } from "effect"
import { Hono } from "hono"
import type { AppEnv } from "../runtime"
import { TodoService } from "./todos.service"

const IdParam = Schema.toStandardSchemaV1(Schema.Struct({ id: Schema.FiniteFromString }))
const CreateTodo = Schema.toStandardSchemaV1(Schema.Struct({ title: Schema.NonEmptyString }))

export const todos = new Hono<AppEnv<TodoService>>()
  .get("/", async (c) => {
    const items = await c.var.runtime.runPromise(TodoService.use((service) => service.list))
    return c.json(items, 200)
  })
  .get("/:id", sValidator("param", IdParam), async (c) => {
    const { id } = c.req.valid("param")
    const todo = await c.var.runtime.runPromise(
      TodoService.use((service) => service.get(id)).pipe(
        Effect.catchTag("TodoNotFound", () => Effect.succeed(null))
      )
    )
    if (todo === null) {
      return c.json({ message: "Todo not found" }, 404)
    }
    return c.json(todo, 200)
  })
  .post("/", sValidator("json", CreateTodo), async (c) => {
    const { title } = c.req.valid("json")
    const todo = await c.var.runtime.runPromise(TodoService.use((service) => service.create(title)))
    return c.json(todo, 201)
  })
