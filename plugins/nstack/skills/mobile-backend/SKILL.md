---
name: mobile-backend
description: How backend code is written in a Cloudflare Worker with Hono, Effect and Drizzle. The only way. It gives the router, the service, the repository, how the repository uses the database, how errors are handled, and what the code must not have. Invoke it before you write, change or review backend code in such a Worker.
---

# Backend

This is how backend code is written. There is no other way.

Read `node_modules/effect/AGENTS.md` completely before you write Effect code. This skill differs from that file in two places, and this skill wins: HTTP is Hono, never `HttpApi`. The database is Drizzle, never `Model.Class` and never an `effect/sql` query.

## Words

- **Router**: the file with the HTTP routes of one feature.
- **Service**: the class with the business rules of one feature.
- **Repository**: the class with the database queries of one feature.
- **Expected error**: a failure that the spec names, for example "not found" or "not permitted". The client gets an answer with its own status.
- **Defect**: a failure that the spec does not name: a bug, or a fault of the database. The client gets a 500.
- **Third-party service**: a system that we do not run and that the backend calls over the network.

## The check

Run `pnpm check` before you say that the work is done. It runs the type check, the Effect check, the lint, and the scans for unused code and copied code. It must exit with 0.

`pnpm check` refuses code that breaks a rule of this skill, and its message says what to write. The review checklist at the end has the rules that it cannot check.

- Fix each finding in the code.
- Never turn off a rule. Never add a disable comment. Never change a limit.

## The files

```
src/index.ts                         the Worker entry
src/runtime.ts                       gives each route `c.var.run`. Do not change it.
src/db/Db.ts                         the database client of one request. Do not change it.
src/db/schema.ts                     each table
src/<feature>/<feature>.routes.ts    the router
src/<feature>/<feature>.service.ts   the service and its expected errors
src/<feature>/<feature>.repo.ts      the repository
src/<name>/<Class>.ts                the module of one third-party service, with the name of its class
```

No other file is in `src`.

- A router calls only its service.
- A service calls repositories and other services.
- A repository calls only `Db`.

A new feature adds two lines to `src/index.ts`: its service layer in the live layer, and `.route("/<feature>", <router>)` on the app.

## 1. The router

A handler does these four steps, in this order, and nothing else:

1. Read the checked input with `c.req.valid(...)`.
2. Run one service method with `c.var.run(...)`.
3. Turn each expected error of that method into a value with `Effect.catchTag`.
4. Return `c.json(body, status)` with the status written out.

The rules:

- Chain each route on one `new Hono<AppEnv<TheService>>()`. Write each handler inline.
- Check each input (`param`, `query`, `json`) with `sValidator` and a schema made with `Schema.toStandardSchemaV1`. A `param` or a `query` value is a string: decode a number with `Schema.FiniteFromString`.
- `c.var.run` is the only way to run an Effect. Never call `Effect.runPromise`, `Effect.runSync` or `ManagedRuntime.make`.
- A router has no business rule, no query, no `Db`, no repository and no transaction. It imports only `hono`, `@hono/standard-validator`, `effect`, the type `AppEnv` and its own service.
- A handler runs one service method. It awaits only `c.var.run(...)`.
- A route answers only with `c.json(body, status)`, with the status as a number. Never `c.notFound()`, `c.text`, `c.html`, `c.redirect` or `new Response`.
- `c.var.run` takes only an Effect that has no error left. The type check refuses a route that does not turn each expected error into a value.
- Read an input only with `c.req.valid(...)`. Never `c.req.json()`, `c.req.param()` or `c.req.query()`.
- When two routes turn the same expected error into the same value, write that one time as a function at the top of the file.

```ts
const IdParam = Schema.toStandardSchemaV1(Schema.Struct({ id: Schema.FiniteFromString }))
const CreateTodo = Schema.toStandardSchemaV1(Schema.Struct({ title: Schema.NonEmptyString }))

const notFoundAsNull = <A, R>(effect: Effect.Effect<A, TodoNotFound, R>) =>
  effect.pipe(Effect.catchTag("TodoNotFound", () => Effect.succeed(null)))

export const todos = new Hono<AppEnv<TodoService>>()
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
    const todo = await c.var.run(TodoService.use((service) => service.create(title)))
    return c.json(todo, 201)
  })
```

## 2. The service

- A service is a class that extends `Context.Service`. Its id is its path: `"app/todos/TodoService"`.
- Each method is `Effect.fn("TodoService.<method>")(function*(...) { ... })`.
- Each business rule is in a service method. A rule is never in a router and never in a repository.
- A method returns data, or it fails with an expected error. See part 5.
- `layerNoDeps` builds the service. `layer` is `layerNoDeps` with the layers of its repositories and services.
- A service imports only `effect`, repositories, other services, third-party modules, and row types from `src/db/schema.ts` with `import type`. It never imports `Db`, `drizzle-orm`, `hono` or a table.
- The class has `static readonly layerNoDeps` and `static readonly layer`.
- Read a setting in the layer, before the methods: `yield* Config.String("NAME")`. A secret is `yield* Config.Redacted("NAME")`. Never read `c.env` or `process.env`.
- Write a log with `Effect.logInfo`, `Effect.logWarning` or `Effect.logError`, with the data as an object in the second argument. Never `console.log`.

```ts
export class TodoService extends Context.Service<TodoService, {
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

      return TodoService.of({ get, create })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(TodoRepo.layer))
}
```

## 3. The repository

- A repository is a class that extends `Context.Service`. Its id is its path: `"app/todos/TodoRepo"`.
- Each method is `Effect.fn("TodoRepo.<method>")(function*(...) { ... })`.
- A method runs queries and returns rows. A read of one row returns the row or `undefined`.
- A repository has no business rule, no check of the input, no expected error and no call to a third-party service.
- A repository is the only place that imports `Db`, `drizzle-orm` or a table. It imports only `effect`, `drizzle-orm`, `Db` and the schema.
- A row type comes from the table: `typeof todos.$inferSelect`. Never write a row type by hand.

```ts
const toRow = (title: string) => ({ title })

export class TodoRepo extends Context.Service<TodoRepo, {
  findById(id: number): Effect.Effect<Todo | undefined>
  insert(title: string): Effect.Effect<Todo>
  insertMany(titles: ReadonlyArray<string>): Effect.Effect<ReadonlyArray<Todo>>
  markDone(id: number): Effect.Effect<Todo | undefined>
  atomic<A, E, R>(steps: Effect.Effect<A, E, R>): Effect.Effect<A, E, R>
}>()("app/todos/TodoRepo") {
  static readonly layer = Layer.effect(
    TodoRepo,
    Effect.gen(function*() {
      const db = yield* Db

      const findById = Effect.fn("TodoRepo.findById")(function*(id: number) {
        const rows = yield* db.select().from(todos).where(eq(todos.id, id)).limit(1).pipe(Effect.orDie)
        return rows[0]
      })

      const insert = Effect.fn("TodoRepo.insert")(function*(title: string) {
        const rows = yield* db.insert(todos).values({ title }).returning().pipe(Effect.orDie)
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

      return TodoRepo.of({ findById, insert, insertMany, markDone, atomic })
    })
  )
}
```

## 4. The repository and the database

- Get the database with `const db = yield* Db` in the layer of the repository. Never make a client. Never import `pg`. Never call `drizzle(...)`.
- A Drizzle query is an Effect. Run it with `yield*`. Never wrap it in `Effect.promise` or `Effect.tryPromise`.
- End each query with `.pipe(Effect.orDie)`. A fault of the database is a defect.
- Each table is in `src/db/schema.ts`.
- Build each query with the query builder of Drizzle. Never import `sql`. Never call `db.execute`.

**One query for many rows.** Never run a query one time for each item.

```ts
// ❌ one insert for each title
yield* Effect.forEach(titles, (title) => repo.insert(title))

// ✅ one insert for all the titles
yield* repo.insertMany(titles)

// ✅ one read for all the ids, in the repository
yield* db.select().from(todos).where(inArray(todos.id, ids)).pipe(Effect.orDie)
```

**A transaction.** Two or more writes that belong together run in one transaction. If one write can succeed while the other fails, the data is wrong.

- Each repository has the method `atomic`, written as in part 3. No other code calls `db.transaction`.
- Write the steps as one service method. Write a second method that gives the steps to `repo.atomic`.
- Each repository call inside the steps joins the transaction. Never pass a `tx` value.
- When a step fails, the database undoes each write of the steps.
- Never call a third-party service inside the steps. Call it after `repo.atomic` returns.

```ts
// The two writes of a follow-up: a new todo, and the old todo marked as done.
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
```

When the old todo does not exist, the method fails with `TodoNotFound`, and the database undoes the insert of the new todo.

## 5. Errors

**An expected error.**

- It is a class made with `Schema.TaggedError`, in the service file. Never `Data.TaggedError`. Never a plain `Error`.
- Only a service raises it: `return yield* new TodoNotFound({ id })`.
- It is in the type of the method: `Effect.Effect<Todo, TodoNotFound>`.
- Only the router turns it into an answer, with one `Effect.catchTag` for each expected error of the method. The answer is `c.json({ message: "..." }, status)`.
- Never `throw`. Never `try`/`catch`. Never return `null` or a status code from a service to mean an error.

```ts
export class TodoNotFound extends Schema.TaggedError<TodoNotFound>()("TodoNotFound", {
  id: Schema.Int
}) {}
```

**A defect.**

- Do not catch a defect. The client gets a 500.
- Catch an error only with `Effect.catchTag`. Never `Effect.catch`, `Effect.catchDefect`, `Effect.catchCause`, `Effect.ignore`, `Effect.option`, `Effect.result`, `Effect.exit`, `Effect.sandbox` or `Effect.orElseSucceed`.
- A fault of the database becomes a defect with `Effect.orDie`, in the repository.

**An error of a third-party service.**

- Each third-party service has one module: the file `src/<name>/<Class>.ts`, for example `src/notify/Notifier.ts`. It is a `Context.Service` class with its own `Schema.TaggedError`. No router, service or repository calls `fetch`. The module imports only `effect`. That error has the fields `retryable: Schema.Boolean` and `cause: Schema.optional(Schema.Defect())`.
- Make the request with `Effect.tryPromise`. Pass `signal` to `fetch`. The `catch` function returns the tagged error.
- Each try has a time limit: `Effect.timeoutOrElse`.
- Retry with this schedule. It retries a maximum of 3 times, and only when `retryable` is true.
- The service that calls the module decides what the failure means. Either it lets the error go to the router, or it catches it with `Effect.catchTag` and a function at the top of the file that writes a log.

```ts
const retrySchedule = Schedule.min([
  Schedule.exponential("200 millis"),
  Schedule.spaced("5 seconds")
]).pipe(
  Schedule.jittered,
  Schedule.upTo({ times: 3 }),
  Schedule.setInputType<NotifyError>(),
  Schedule.while(({ input }) => input.retryable)
)

const post = Effect.fn("Notifier.post")(function*(count: number) {
  const response = yield* Effect.tryPromise({
    try: (signal) => fetch(url, { method: "POST", signal, body: JSON.stringify({ count }) }),
    catch: (cause) => new NotifyError({ status: 0, retryable: true, cause })
  })
  if (!response.ok) {
    return yield* new NotifyError({ status: response.status, retryable: response.status >= 500 })
  }
})

const todosCreated = Effect.fn("Notifier.todosCreated")(function*(count: number) {
  yield* post(count).pipe(
    Effect.timeoutOrElse({
      duration: "2 seconds",
      orElse: () => Effect.fail(new NotifyError({ status: 0, retryable: true }))
    }),
    Effect.retry(retrySchedule)
  )
})
```

```ts
// In the service file, at the top level: the failure is not essential, so it is a log.
const logNotifyFailure = (error: NotifyError) => Effect.logWarning("notify failed", { status: error.status })

yield* notifier.todosCreated(made.length).pipe(Effect.catchTag("NotifyError", logNotifyFailure))
```

## 6. What the code must not have

`pnpm check` refuses each of these.

**An `if` or a loop inside another `if` or loop.** Return early.

```ts
// ❌
if (todo !== undefined) {
  if (todo.completed) {
    return yield* new AlreadyDone({ id })
  }
}

// ✅
if (todo === undefined) {
  return yield* new TodoNotFound({ id })
}
if (todo.completed) {
  return yield* new AlreadyDone({ id })
}
```

**A function with a complexity score above 5.** Each `if`, loop and ternary adds 1. A chain of `&&` or `||` adds 1. Split the function into smaller functions.

**A function inside a function.** One shape is permitted: the Effect layer of part 2 and part 3, where each method is inside the layer. A method has no function inside it. Write the function at the top level of the file and give its name.

```ts
// ❌ a function inside a method
const made = yield* repo.insertMany(titles.map((title) => title.trim()))

// ✅ at the top level of the file
const trim = (title: string) => title.trim()
// in the method
const made = yield* repo.insertMany(titles.map(trim))
```

**A factory function**: a function that returns a function, or that returns an object of functions.

```ts
// ❌
const makeTodoHelpers = (repo: TodoRepo["Service"]) => ({
  find: (id: number) => repo.findById(id),
  add: (title: string) => repo.insert(title)
})
```

Only the Effect layer builds a service, with `TodoService.of({ ... })`.

**The others**: an `else` after a `return`, a nested ternary, `console.log`, `throw`, `try`, `new Error`, the `sql` import, `db.execute`, a query inside a loop, an import that the layers do not permit, an unstable Effect API (for example `HttpApi` or `effect/sql`), and a comment that turns off a check (`oxlint-disable`, `@ts-expect-error`, `@ts-ignore`).

## Review checklist

`pnpm check` holds each other rule of this skill. It cannot check these items. Check them by hand. Reject the change if an item is true.

1. `pnpm check` does not exit with 0.
2. The change turns off a check for a whole file (`/* oxlint-disable */`), changes a limit, or removes a rule from `.oxlintrc.json` or `tsconfig.json`.
3. A router has a business rule: a condition on data that is not the conversion of a result to an answer.
4. A repository has a business rule or a check of the input.
5. A row type is written by hand.
6. Two or more writes that belong together are not in one `repo.atomic(...)`.
7. The steps of `repo.atomic(...)` call a method that calls a third-party service.
8. A method runs a query one time for each item, in a way that `pnpm check` did not find.
9. A secret is not read with `Config.Redacted`.
10. The change edits `src/runtime.ts` or `src/db/Db.ts`.
11. The service layer of a new feature is not in the live layer of `src/index.ts`.
