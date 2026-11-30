import { Context, Effect, Layer, Schema } from "effect"
import { type NotifyError, Notifier } from "../notify/Notifier"
import { TodoRepo } from "./todos.repo"

export class TodoNotFound extends Schema.TaggedError<TodoNotFound>()("TodoNotFound", {
  id: Schema.Int
}) {}

export class EmptyTitle extends Schema.TaggedError<EmptyTitle>()("EmptyTitle", {
  position: Schema.Int
}) {}

type Todo = { id: number; title: string; completed: boolean; createdAt: Date }

const trim = (title: string) => title.trim()
const isBlank = (title: string) => title.trim() === ""
const logNotifyFailure = (error: NotifyError) => Effect.logWarning("notify failed", { status: error.status })

export class TodoService extends Context.Service<TodoService, {
  readonly list: Effect.Effect<ReadonlyArray<Todo>>
  get(id: number): Effect.Effect<Todo, TodoNotFound>
  create(title: string): Effect.Effect<Todo>
  /** All the todos are made, or none. */
  createMany(titles: ReadonlyArray<string>): Effect.Effect<ReadonlyArray<Todo>, EmptyTitle>
  /** Makes a new todo and marks the old one as done. Both, or none. */
  followUp(id: number, title: string): Effect.Effect<Todo, TodoNotFound>
}>()("app/todos/TodoService") {
  static readonly layerNoDeps = Layer.effect(
    TodoService,
    Effect.gen(function*() {
      const repo = yield* TodoRepo
      const notifier = yield* Notifier

      const get = Effect.fn("TodoService.get")(function*(id: number) {
        const todo = yield* repo.findById(id)
        if (todo === undefined) {
          return yield* new TodoNotFound({ id })
        }
        return todo
      })

      const create = Effect.fn("TodoService.create")(function*(title: string) {
        return yield* repo.insert(title)
      })

      const createMany = Effect.fn("TodoService.createMany")(function*(titles: ReadonlyArray<string>) {
        const position = titles.findIndex(isBlank)
        if (position !== -1) {
          return yield* new EmptyTitle({ position })
        }
        const made = yield* repo.insertMany(titles.map(trim))
        // The outside call is not essential. Its fault does not undo the todos.
        yield* notifier.todosCreated(made.length).pipe(Effect.catchTag("NotifyError", logNotifyFailure))
        return made
      })

      // The two writes of a follow-up. They run in one transaction: see `followUp`.
      const followUpSteps = Effect.fn("TodoService.followUpSteps")(function*(id: number, title: string) {
        const made = yield* repo.insert(title.trim())
        const done = yield* repo.markDone(id)
        if (done === undefined) {
          return yield* new TodoNotFound({ id })
        }
        return made
      })

      const followUp = Effect.fn("TodoService.followUp")((id: number, title: string) =>
        repo.atomic(followUpSteps(id, title)))

      return TodoService.of({ list: repo.list, get, create, createMany, followUp })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide([TodoRepo.layer, Notifier.layer]))
}
