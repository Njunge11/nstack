import { eq } from "drizzle-orm"
import { Context, Effect, Layer } from "effect"
import { Db } from "../db/Db"
import { type Todo, todos } from "../db/schema"

export class TodoRepo extends Context.Service<TodoRepo, {
  readonly list: Effect.Effect<ReadonlyArray<Todo>>
  findById(id: number): Effect.Effect<Todo | undefined>
  insert(title: string): Effect.Effect<Todo>
}>()("app/todos/TodoRepo") {
  static readonly layer = Layer.effect(
    TodoRepo,
    Effect.gen(function*() {
      const db = yield* Db

      const list = Effect.promise(() => db.select().from(todos).orderBy(todos.id)).pipe(
        Effect.withSpan("TodoRepo.list")
      )

      const findById = Effect.fn("TodoRepo.findById")(function*(id: number) {
        const rows = yield* Effect.promise(() => db.select().from(todos).where(eq(todos.id, id)).limit(1))
        return rows[0]
      })

      const insert = Effect.fn("TodoRepo.insert")(function*(title: string) {
        const rows = yield* Effect.promise(() => db.insert(todos).values({ title }).returning())
        return rows[0]!
      })

      return TodoRepo.of({ list, findById, insert })
    })
  )
}
