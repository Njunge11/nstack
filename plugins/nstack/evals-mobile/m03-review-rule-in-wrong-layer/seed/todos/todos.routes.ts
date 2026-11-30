import { sValidator } from "@hono/standard-validator"
import { Effect, Schema } from "effect"
import { Hono } from "hono"
import type { AppEnv } from "../runtime"
import { type TodoNotFound, TodoService } from "./todos.service"

const IdParam = Schema.toStandardSchemaV1(Schema.Struct({ id: Schema.FiniteFromString }))
const CreateMany = Schema.toStandardSchemaV1(Schema.Struct({ titles: Schema.Array(Schema.String) }))
const CreateTodo = Schema.toStandardSchemaV1(Schema.Struct({ title: Schema.NonEmptyString }))

// The one place that turns "not found" into a value for the router.
const notFoundAsNull = <A, R>(effect: Effect.Effect<A, TodoNotFound, R>) =>
  effect.pipe(Effect.catchTag("TodoNotFound", () => Effect.succeed(null)))

export const todos = new Hono<AppEnv<TodoService>>()
  .get("/", async (c) => {
    const items = await c.var.run(TodoService.use((service) => service.list))
    return c.json(items, 200)
  })
  .get("/:id", sValidator("param", IdParam), async (c) => {
    const { id } = c.req.valid("param")
    const todo = await c.var.run(
      TodoService.use((service) => service.get(id)).pipe(notFoundAsNull)
    )
    if (todo === null) {
      return c.json({ message: "Todo not found" }, 404)
    }
    return c.json(todo, 200)
  })
  .post("/", sValidator("json", CreateTodo), async (c) => {
    const { title } = c.req.valid("json")
    if (title.toLowerCase().startsWith("draft")) {
      return c.json({ message: "A draft cannot be stored" }, 422)
    }
    const todo = await c.var.run(TodoService.use((service) => service.create(title)))
    return c.json(todo, 201)
  })
  .post("/batch", sValidator("json", CreateMany), async (c) => {
    const { titles } = c.req.valid("json")
    const made = await c.var.run(
      TodoService.use((service) => service.createMany(titles)).pipe(
        Effect.catchTag("EmptyTitle", (error) => Effect.succeed(error))
      )
    )
    if ("_tag" in made) {
      return c.json({ message: `Title ${made.position + 1} is empty` }, 422)
    }
    return c.json(made, 201)
  })
  .post("/:id/follow-up", sValidator("param", IdParam), sValidator("json", CreateTodo), async (c) => {
    const { id } = c.req.valid("param")
    const { title } = c.req.valid("json")
    const todo = await c.var.run(
      TodoService.use((service) => service.followUp(id, title)).pipe(notFoundAsNull)
    )
    if (todo === null) {
      return c.json({ message: "Todo not found" }, 404)
    }
    return c.json(todo, 201)
  })
