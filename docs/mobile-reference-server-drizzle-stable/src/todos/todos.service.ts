import { Context, Effect, Layer, Schema } from "effect"
import type { Todo } from "../db/schema"
import { TodoRepo } from "./todos.repo"

export class TodoNotFound extends Schema.TaggedError<TodoNotFound>()("TodoNotFound", {
  id: Schema.Int
}) {}

export class TodoService extends Context.Service<TodoService, {
  readonly list: Effect.Effect<ReadonlyArray<Todo>>
  get(id: number): Effect.Effect<Todo, TodoNotFound>
  create(title: string): Effect.Effect<Todo>
}>()("app/todos/TodoService") {
  static readonly layerNoDeps = Layer.effect(
    TodoService,
    Effect.gen(function*() {
      const repo = yield* TodoRepo

      const get = Effect.fn("TodoService.get")(function*(id: number) {
        const todo = yield* repo.findById(id)
        if (todo === undefined) {
          return yield* new TodoNotFound({ id })
        }
        return todo
      })

      const create = Effect.fn("TodoService.create")(function*(title: string) {
        return yield* repo.insert(title.trim())
      })

      return TodoService.of({ list: repo.list, get, create })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(TodoRepo.layer))
}
