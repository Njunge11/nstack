import { eq } from "drizzle-orm"
import { Context, Effect, Layer } from "effect"
import { Db } from "../db/Db"
import { type Todo, todos } from "../db/schema"

const toRow = (title: string) => ({ title })

export class TodoRepo extends Context.Service<TodoRepo, {
  readonly list: Effect.Effect<ReadonlyArray<Todo>>
  findById(id: number): Effect.Effect<Todo | undefined>
  insert(title: string): Effect.Effect<Todo>
  /** One statement for all the rows. */
  insertMany(titles: ReadonlyArray<string>): Effect.Effect<ReadonlyArray<Todo>>
  markDone(id: number): Effect.Effect<Todo | undefined>
  /** Runs the steps in one transaction. A failure rolls back each write. */
  atomic<A, E, R>(steps: Effect.Effect<A, E, R>): Effect.Effect<A, E, R>
}>()("app/todos/TodoRepo") {
  static readonly layer = Layer.effect(
    TodoRepo,
    Effect.gen(function*() {
      const db = yield* Db

      // A query of Drizzle is an Effect. A database fault is not an expected error.
      const list = db.select().from(todos).orderBy(todos.id).pipe(Effect.orDie, Effect.withSpan("TodoRepo.list"))

      const findById = Effect.fn("TodoRepo.findById")(function*(id: number) {
        const rows = yield* db.select().from(todos).where(eq(todos.id, id)).limit(1).pipe(Effect.orDie)
        return rows[0]
      })

      const insert = Effect.fn("TodoRepo.insert")(function*(title: string) {
        const rows = yield* db.insert(todos).values({ title: title.trim().slice(0, 255) }).returning().pipe(Effect.orDie)
        return rows[0]!
      })

      const insertMany = Effect.fn("TodoRepo.insertMany")(function*(titles: ReadonlyArray<string>) {
        return yield* db.insert(todos).values(titles.map(toRow)).returning().pipe(Effect.orDie)
      })

      const markDone = Effect.fn("TodoRepo.markDone")(function*(id: number) {
        const rows = yield* db.update(todos).set({ completed: true }).where(eq(todos.id, id)).returning().pipe(Effect.orDie)
        return rows[0]
      })

      const atomic = <A, E, R>(steps: Effect.Effect<A, E, R>) =>
        db.transaction(() => steps).pipe(Effect.catchTag("SqlError", Effect.die))

      return TodoRepo.of({ list, findById, insert, insertMany, markDone, atomic })
    })
  )
}
