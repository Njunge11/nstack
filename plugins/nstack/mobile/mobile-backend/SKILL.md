---
name: mobile-backend
description: How backend code is written in a Cloudflare Worker with Hono, Effect and Drizzle, in the same package as an Expo app. The only way. It gives the router, the service, the repository, how the repository uses the database, the tables and their migrations, a list with search, filters and pages, the owner of each row, a write that is safe to repeat, sign-in on the server with Better Auth, how errors are handled, and what the code must not have. Use it before backend code of such a Worker is written, changed or reviewed - an API route or an endpoint, a service, a query, a table, a column, an index, a migration, a search, a filter, a pagination, or the session of a request. It is not for the screens of the app. Use it also to build the `## Backend` section of an implementation checklist: its argument is the path of the checklist.
---

# Backend
**Argument:** `$ARGUMENTS`
- The argument is `plan` or `push`: a general skill invoked this skill for the stack facts of the repo. Read `${CLAUDE_SKILL_DIR}/<argument>.md` in full with the Read tool, in one call. Then continue the work of the skill that invoked this one. Do no other part of this skill.
- The argument is the path of a checklist: build its `## Backend` section. Read `${CLAUDE_SKILL_DIR}/build.md` in full with the Read tool, in one call, and follow it.
- No argument: the parts below are the rules of the code.

HTTP is Hono, never `HttpApi`. The database is Drizzle, never `Model.Class` and never an `effect/sql` query.

## The shared files, before other work
A **shared file** is a file that each project needs one time. Each shared file is a complete file in the `assets/` folder of this skill, at its path in the project. Never write a shared file by hand. Never change a shared file.
```
eslint.worker.js         the lint rules of this skill
drizzle.config.ts        the settings of `drizzle-kit`
src/server/runtime.ts    `withRuntime` gives each route `c.var.run`. The type `AppEnv`
src/server/Db.ts         `Db`, the database client of one request
src/server/auth.ts       Better Auth: `withAuth`, `withSession`, `authOptions`
src/db/auth-schema.ts    the tables of Better Auth
```
Do these steps in the root of the project, before other work.
1. Copy each shared file. The command copies each shared file over an old version of the project.
2. Install the packages of the shared files. A project with no Worker gets the packages of the Worker first: the second line of the command installs them only when `drizzle-orm` is not installed. Each package is its latest stable version. Only `drizzle-orm` is its release candidate (`@rc`): `src/server/Db.ts` uses `drizzle-orm/effect-postgres`, and the stable version does not have it.
3. Give the lint rules to `eslint.config.js`: the last entry of its `defineConfig` list is `...require("./eslint.worker.js")`. `bunx expo lint` makes `eslint.config.js` when the project has none.
4. Wire the Worker entry, `src/server/index.ts`: `withAuth` is the first middleware, then the route of Better Auth, then `withSession`, then `withRuntime`, then the router of each feature. Part 7 has the tables of Better Auth, and part 10 has its Worker settings.
5. Add the local files of Wrangler to `.gitignore`: `.dev.vars` has the local secrets, and `.wrangler/` has the local state.
```sh
rsync -rc "${CLAUDE_SKILL_DIR}/assets/" .
[ -d node_modules/drizzle-orm ] || { bun add hono @hono/standard-validator effect @effect/sql-pg drizzle-orm@rc && bun add -d wrangler; }
bun add better-auth @better-auth/expo @better-auth/drizzle-adapter pg && bun add -d @types/pg eslint-plugin-sonarjs "drizzle-kit@$(node -p "require('./node_modules/drizzle-orm/package.json').version")" && bunx expo install "eslint@^9.0.0" eslint-config-expo -- --dev
[ -f eslint.config.js ] || bunx expo lint || true
grep -q eslint.worker eslint.config.js || perl -0pi -e 's/,?\s*\]\);?\s*$/,\n  ...require(".\/eslint.worker.js")\n])\n/' eslint.config.js
grep -q '^\.wrangler/' .gitignore || printf '.dev.vars*\n.wrangler/\n' >> .gitignore
```
```ts
// src/server/index.ts
const liveLayer = (env: Env) =>
  TodoService.layer.pipe(
    Layer.provide(Db.layer(env.HYPERDRIVE.connectionString)),
    Layer.provideMerge(CloudflareTracer.layer)
  )
const app = new Hono<AppEnv<TodoService>>()
  .use(withAuth)
  .all("/api/auth/*", (c) => c.var.auth.handler(c.req.raw))
  .use(withSession)
  .use(withRuntime(liveLayer))
  .route("/todos", todos)
export type AppType = typeof app
```

## The check
The work is done only when each of the two commands exits with 0. Run the check before you say that the work is done. The check refuses code that breaks a rule of this skill, and its message says what to write.
- Fix each finding in the code. Never turn off a rule. Never add a disable comment. Never change a limit.
- Code that was in the project before the task and that fails the check is corrected in the same change, also in a file that is not Worker code. Never ask if you must correct it. Never end the work with a failed check.
  - ❌ The last report says: "The lint has 3 errors in old queries with no owner. Must I add the owner?"
  - ✅ The same change gives the owner to each old query (part 9) and wires sign-in (step 4 of the shared files). The check exits with 0.

## The files
```
src/server/index.ts                               the Worker entry
src/db/schema.ts                                  each table
src/features/<feature>/api/<feature>.routes.ts    the router
src/features/<feature>/api/<feature>.service.ts   the service and its expected errors
src/features/<feature>/db/<feature>.repo.ts       the repository
src/server/<name>/<Class>.ts                      the module of one third-party service, with the name of its class
drizzle/                                          the migrations
```
- A feature is a folder. Each file of the feature is in it. No other file of Worker code is in `src`.
- The chat is a surface, not a feature. `src/chat/` has the general parts. Each feature keeps its tools (`api/<feature>.tools.ts`) and its prompt (`api/<feature>.prompt.ts`).
- `src/server/index.ts` is the one file that names each feature. A new feature adds two lines to it: its service layer in the live layer, and `.route("/<feature>", <router>)` on the app. Step 4 of "The shared files, before other work" has the sample.
- UI code imports Worker code only with `import type`. `src/server/index.ts` exports the type `AppType` for it.
- A feature never imports from a different feature.
```ts
// ❌ in `src/features/lists/db/lists.repo.ts`: an import from a different feature
import { TodoRepo } from "../../todos/db/todos.repo"
// ✅ in `src/features/todos/api/todos.service.ts`: the repository of its feature
import { type TodoCursor, type TodoFilters, TodoRepo } from "../db/todos.repo"
```

## 1. The router
A handler does these four steps, in this order, and nothing else:
1. Read the checked input with `c.req.valid(...)`. Never `c.req.json()`, `c.req.param()` or `c.req.query()`.
2. Run one service method with `c.var.run(...)`. Await nothing else.
3. Turn each expected error of that method into a value with `Effect.catchTag`. `c.var.run` takes only an Effect that has no error left.
4. Return `c.json(body, status)` with the status as a number. Never `c.notFound()`, `c.text`, `c.html`, `c.redirect` or `new Response`.

The rules:
- Chain each route on one `new Hono<AppEnv<TheService>>()`. Write each handler inline.
- Check each input (`param`, `query`, `json`, `header`) with `sValidator` and a schema made with `Schema.toStandardSchemaV1`. A `param` or a `query` value is a string: decode a number with `Schema.FiniteFromString`.
- The input schema of a route names only the fields that the client can set. A field that the Worker sets (`id`, `userId`, `completed`, `createdAt`) is never in it.
- The first argument of each service method is the owner: `c.var.user.id`. Never read the owner from the input.
- `c.var.run` is the only way to run an Effect. Never call `Effect.runPromise`, `Effect.runSync` or `ManagedRuntime.make`.
- A router has no business rule, no query, no `Db`, no repository and no transaction. It imports only `hono`, `@hono/standard-validator`, `effect`, the type `AppEnv` and its own service.
- When two routes turn the same expected error into the same value, write that one time as a function at the top of the file.
```ts
const IdParam = Schema.toStandardSchemaV1(Schema.Struct({ id: Schema.FiniteFromString }))
const CreateTodo = Schema.toStandardSchemaV1(Schema.Struct({
  title: Schema.NonEmptyString,
  priority: Schema.optional(Schema.Literals(["low", "normal", "high"]))
}))
const WriteHeader = Schema.toStandardSchemaV1(Schema.Struct({
  "idempotency-key": Schema.NonEmptyString.check(Schema.isMaxLength(200))
}))
const notFoundAsNull = <A, R>(effect: Effect.Effect<A, TodoNotFound, R>) =>
  effect.pipe(Effect.catchTag("TodoNotFound", () => Effect.succeed(null)))
export const todos = new Hono<AppEnv<TodoService>>()
// ... the list route: see part 8
  .get("/:id", sValidator("param", IdParam), async (c) => {
    const { id } = c.req.valid("param")
    const todo = await c.var.run(
      TodoService.use((service) => service.get(c.var.user.id, id)).pipe(notFoundAsNull)
    )
    if (todo === null) {
      return c.json({ message: "Todo not found" }, 404)
    }
    return c.json(todo, 200)
  })
  .post("/", sValidator("header", WriteHeader), sValidator("json", CreateTodo), async (c) => {
    const key = c.req.valid("header")["idempotency-key"]
    const input = c.req.valid("json")
    const todo = await c.var.run(TodoService.use((service) => service.create(c.var.user.id, key, input)))
    return c.json(todo, 201)
  })
```

## 2. The service
- A service is a class that extends `Context.Service`. Its id is its path: `"app/todos/TodoService"`.
- Each method is `Effect.fn("TodoService.<method>")(function*(...) { ... })`.
- Each business rule is in a service method.
- A method returns data, or it fails with an expected error. See part 5.
- A service imports only `effect`, the repository of its feature, third-party modules, and row types from `src/db/schema.ts` with `import type`. It never imports `Db`, `drizzle-orm`, `hono` or a table.
- The class has `static readonly layerNoDeps`, which builds the service, and `static readonly layer`: `layerNoDeps` with the layers of its repository and its third-party modules.
- Read a setting in the layer, before the methods: `yield* Config.String("NAME")`. A secret is `yield* Config.Redacted("NAME")`. Never read `c.env` or `process.env`.
- Write a log with `Effect.logInfo`, `Effect.logWarning` or `Effect.logError`, with the data as an object in the second argument. Never `console.log`.
```ts
export class TodoService extends Context.Service<TodoService, {
  list(userId: string, query: ListQuery): Effect.Effect<TodoPage>
  get(userId: string, id: number): Effect.Effect<Todo, TodoNotFound>
  create(userId: string, key: string, input: TodoInput): Effect.Effect<Todo>
// ...
}>()("app/todos/TodoService") {
  static readonly layerNoDeps = Layer.effect(
    TodoService,
    Effect.gen(function*() {
      const repo = yield* TodoRepo
// ... `list`: see part 8
      const get = Effect.fn("TodoService.get")(function*(userId: string, id: number) {
        const todo = yield* repo.findById(userId, id)
        if (todo === undefined) {
          return yield* new TodoNotFound({ id })
        }
        return todo
      })
      const create = Effect.fn("TodoService.create")(function*(userId: string, key: string, input: TodoInput) {
        return yield* repo.insert(userId, { userId, idempotencyKey: key, title: input.title.trim(), priority: input.priority })
      })
// ...
      return TodoService.of({ list, get, getMany, create, createMany, followUp })
    })
  )
  static readonly layer = this.layerNoDeps.pipe(Layer.provide([TodoRepo.layer, Notifier.layer]))
}
```

## 3. The repository
- A repository is a class that extends `Context.Service`. Its id is its path: `"app/todos/TodoRepo"`.
- Each method is `Effect.fn("TodoRepo.<method>")(function*(...) { ... })`.
- A method runs queries and returns rows. A read of one row returns the row or `undefined`.
- A repository has no business rule, no check of the input, no expected error and no call to a third-party service.
- A repository is the only place that imports `Db`, `drizzle-orm` or a table. It imports only `effect`, `drizzle-orm`, `Db` and the schema.
- A row type comes from the table: `typeof todos.$inferSelect`. Never write a row type by hand.
- A query selects the fields that go out. It does not send each column: `select` and `returning` always get `fields`.
- Each query has the owner in its `where`. See part 9.
```ts
const fields = { id: todos.id, title: todos.title, priority: todos.priority, completed: todos.completed, createdAt: todos.createdAt }
export class TodoRepo extends Context.Service<TodoRepo, {
  list(userId: string, filters: TodoFilters, cursor: TodoCursor | undefined, limit: number): Effect.Effect<ReadonlyArray<Todo>>
  findById(userId: string, id: number): Effect.Effect<Todo | undefined>
  insert(userId: string, row: NewTodo): Effect.Effect<Todo>
// ...
  atomic<A, E, R>(steps: Effect.Effect<A, E, R>): Effect.Effect<A, E, R>
}>()("app/todos/TodoRepo") {
  static readonly layer = Layer.effect(
    TodoRepo,
    Effect.gen(function*() {
      const db = yield* Db
// ... `list`: see part 8. `insert`: see part 9
      const findById = Effect.fn("TodoRepo.findById")(function*(userId: string, id: number) {
        const rows = yield* db.select(fields).from(todos).where(and(eq(todos.userId, userId), eq(todos.id, id))).limit(1).pipe(Effect.orDie)
        return rows[0]
      })
      const atomic = <A, E, R>(steps: Effect.Effect<A, E, R>) =>
        db.transaction(() => steps).pipe(Effect.catchTag("SqlError", Effect.die))
      return TodoRepo.of({ list, findById, findByIds, insert, insertMany, markDone, atomic })
    })
  )
}
```

## 4. The repository and the database
- Get the database with `const db = yield* Db` in the layer of the repository. Never make a client. Never import `pg`. Never call `drizzle(...)`.
- A Drizzle query is an Effect. Run it with `yield*`. Never wrap it in `Effect.promise` or `Effect.tryPromise`.
- End each query with `.pipe(Effect.orDie)`. A fault of the database is a defect.
- Build each query with the query builder of Drizzle. Never import `sql`. Never call `db.execute`. Only `src/db/schema.ts` writes an `sql` expression: the search expression of a table. See part 7.

**One query for many rows.** Never run a query one time for each item.
```ts
// ❌ one insert for each title
yield* Effect.forEach(titles, (title) => repo.insert(userId, { userId, idempotencyKey: key, title }))
// ✅ one insert for all the titles
        const made = yield* repo.insertMany(userId, toRows(userId, key, titles))
// ✅ one read for all the ids, in the repository
        return yield* db.select(fields).from(todos).where(and(eq(todos.userId, userId), inArray(todos.id, ids))).pipe(Effect.orDie)
```
**A transaction.** Two or more writes that belong together run in one transaction.
- Each repository has the method `atomic`, written as in part 3. No other code calls `db.transaction`.
- Write the steps as one service method. Write a second method that gives the steps to `repo.atomic`.
- Each repository call inside the steps joins the transaction. Never pass a `tx` value.
- Never call a third-party service inside the steps. Call it after `repo.atomic` returns.
```ts
// The two writes of a follow-up: a new todo, and the old todo marked as done.
const followUpSteps = Effect.fn("TodoService.followUpSteps")(function*(userId: string, key: string, id: number, title: string) {
  const made = yield* repo.insert(userId, { userId, idempotencyKey: key, title: title.trim() })
  const done = yield* repo.markDone(userId, id)
  if (done === undefined) {
    return yield* new TodoNotFound({ id })
  }
  return made
})
const followUp = Effect.fn("TodoService.followUp")((userId: string, key: string, id: number, title: string) =>
  repo.atomic(followUpSteps(userId, key, id, title)))
```

## 5. Errors
**An expected error.**
- It is a class made with `Schema.TaggedError`, in the service file. Never `Data.TaggedError`. Never a plain `Error`.
- Only a service raises it: `return yield* new TodoNotFound({ id })`.
- It is in the type of the method: `Effect.Effect<Todo, TodoNotFound>`.
- Only the router turns it into an answer: `c.json({ message: "..." }, status)`.
- Never `throw`. Never `try`/`catch`. Never return `null` or a status code from a service to mean an error.
```ts
export class TodoNotFound extends Schema.TaggedError<TodoNotFound>()("TodoNotFound", {
  id: Schema.Int
}) {}
```
**A defect.**
- Never catch a defect. Catch an error only with `Effect.catchTag`. Never `Effect.catch`, `Effect.catchDefect`, `Effect.catchCause`, `Effect.ignore`, `Effect.option`, `Effect.result`, `Effect.exit`, `Effect.sandbox` or `Effect.orElseSucceed`.

**An error of a third-party service.**
- Each third-party service has one module, for example `src/server/notify/Notifier.ts`. It is a `Context.Service` class with its own `Schema.TaggedError`. No router, service or repository calls `fetch`. The module imports only `effect`. That error has the fields `retryable: Schema.Boolean` and `cause: Schema.optional(Schema.Defect())`.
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
    try: (signal) => fetch(url, { method: "POST", signal, headers, body: JSON.stringify({ count }) }),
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
// In the service file, at the top level: the failure is not essential, so it is a log.
const logNotifyFailure = (error: NotifyError) => Effect.logWarning("notify failed", { status: error.status })
yield* notifier.todosCreated(made.length).pipe(Effect.catchTag("NotifyError", logNotifyFailure))
```

## 6. What the code must not have
The check refuses each of these.

**An `if` or a loop inside another `if` or loop.** Return early.
```ts
// ❌
if (position === -1) {
  const made = yield* repo.insertMany(userId, toRows(userId, key, titles))
  if (made.length > 0) {
    yield* notifier.todosCreated(made.length)
  }
}
// ✅
if (position !== -1) {
  return yield* new EmptyTitle({ position })
}
const made = yield* repo.insertMany(userId, toRows(userId, key, titles))
```
**A function with a complexity score above 5.** Each `if`, loop and ternary adds 1. A chain of `&&` or `||` adds 1. Split the function into smaller functions.

**A function inside a function.** One shape is permitted: the Effect layer of part 2 and part 3, where each method is inside the layer. A method has no function inside it. Write the function at the top level of the file and give its name.
```ts
// ❌ a function inside a method
const position = titles.findIndex((title) => title.trim() === "")
// ✅ at the top level of the file
const isBlank = (title: string) => title.trim() === ""
// in the method
const position = titles.findIndex(isBlank)
```
**A factory function**: a function that returns a function, or that returns an object of functions.
```ts
// ❌
const makeTodoHelpers = (repo: TodoRepo["Service"]) => ({
  find: (userId: string, id: number) => repo.findById(userId, id),
  done: (userId: string, id: number) => repo.markDone(userId, id)
})
```
Only the Effect layer builds a service, with `TodoService.of({ ... })`.

**The others**: an `else` after a `return`, a nested ternary, an unstable Effect API (for example `HttpApi` or `effect/sql`), and a comment that turns off a check (`eslint-disable`, `@ts-expect-error`, `@ts-ignore`).

## 7. The tables
- Each shape is written one time, as a table in `src/db/schema.ts`. The row type (`$inferSelect`) and the insert type (`$inferInsert`) come from the table.
- Each rule on the data is a constraint in the database: `.notNull()`, a foreign key (`.references(...)`), `unique(...)`.
- Each list query has an index for its `where` and its `order by`: first the columns of the `where`, then the columns of the `order by`.
- Search is PostgreSQL full-text search. The table has a `gin` index on `to_tsvector`, and one function with the same expression makes the condition of the query. Never `like` or `ilike`.
- The tables of Better Auth are Drizzle tables. They are in `src/db/auth-schema.ts`, and `src/db/schema.ts` exports them.
```ts
// src/db/schema.ts
export * from "./auth-schema"
export const todoPriority = pgEnum("todo_priority", ["low", "normal", "high"])
export const todos = pgTable("todos", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 255 }).notNull(),
  priority: todoPriority("priority").notNull().default("normal"),
  completed: boolean("completed").notNull().default(false),
  idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, precision: 3 }).notNull().defaultNow()
}, (table) => [
  unique("todos_idempotency_key_unique").on(table.userId, table.idempotencyKey),
  index("todos_list_index").on(table.userId, table.createdAt, table.id),
  index("todos_title_search_index").using("gin", sql`to_tsvector('english', ${table.title})`)
])
export const todoSearch = (q: string) => sql`to_tsvector('english', ${todos.title}) @@ websearch_to_tsquery('english', ${q})`
export type Todo = Pick<typeof todos.$inferSelect, "id" | "title" | "priority" | "completed" | "createdAt">
export type NewTodo = typeof todos.$inferInsert
```
- A column that the app reads is never renamed and never removed in one step. Old app versions are on phones, and they read the old name. Add the new column next to the old column. The old column stays.
```ts
// ❌ a new name in one step: an old app version reads `title`
  name: varchar("name", { length: 255 }).notNull(),
// ✅ `title` stays, and the new column `priority` has a default
  title: varchar("title", { length: 255 }).notNull(),
  priority: todoPriority("priority").notNull().default("normal"),
```
- A migration is made by `drizzle-kit`. After each change of `src/db/schema.ts`, run the command. It writes a new folder in `drizzle/` with `migration.sql` and `snapshot.json`. Never write a migration by hand. Never change a migration after it ran: a new change is a new migration.
```sh
bunx drizzle-kit generate
```

## 8. A list
- A list is in pages with a cursor. Never `offset`.
- The sort order has a tie-breaker, so the order is unique: `createdAt`, then `id`. The cursor has the two values, and the `where` compares the two. A `Date` has milliseconds only: a sort column of time has `precision: 3`, so the value of the cursor is equal to the stored value.
- The `where` of a list is built from the optional filters: `and(...)` leaves out each `undefined`. The search condition is the function of the table: `todoSearch`.
```ts
// src/features/todos/db/todos.repo.ts
const after = (cursor: TodoCursor) =>
  or(lt(todos.createdAt, cursor.createdAt), and(eq(todos.createdAt, cursor.createdAt), lt(todos.id, cursor.id)))
const listWhere = (userId: string, filters: TodoFilters, cursor: TodoCursor | undefined) =>
  and(
    eq(todos.userId, userId),
    filters.q ? todoSearch(filters.q) : undefined,
    filters.status === "open" ? eq(todos.completed, false) : undefined,
    filters.status === "done" ? eq(todos.completed, true) : undefined,
    cursor ? after(cursor) : undefined
  )
// ... in the layer
      const list = Effect.fn("TodoRepo.list")(function*(userId: string, filters: TodoFilters, cursor: TodoCursor | undefined, limit: number) {
        return yield* db.select(fields).from(todos).where(listWhere(userId, filters, cursor)).limit(limit).orderBy(desc(todos.createdAt), desc(todos.id)).pipe(Effect.orDie)
      })
```
- A page has a maximum size. A bigger request gets the maximum. A request with no size, or with 0, gets the default size. A negative size fails the check of the input.
- The answer of a list is `{ items, nextCursor }`. `nextCursor` is `null` when the page is not full: the list has no more rows.
- The service file has `PageCursor`. The router decodes the `cursor` of the request with it, and the service encodes `nextCursor` with it. An empty `cursor` is the first page.
```ts
// src/features/todos/api/todos.service.ts
export const PageCursor = Schema.StringFromBase64Url.pipe(
  Schema.decodeTo(Schema.fromJsonString(Schema.Struct({ createdAt: Schema.DateFromMillis, id: Schema.Int })))
)
const encodeCursor = Schema.encodeSync(PageCursor)
const defaultPageSize = 20
const maxPageSize = 100
// ... in the layer
      const list = Effect.fn("TodoService.list")(function*(userId: string, query: ListQuery) {
        const size = Math.min(query.pageSize || defaultPageSize, maxPageSize)
        const items = yield* repo.list(userId, query, query.cursor || undefined, size)
        const last = items.at(size - 1)
        return { items, nextCursor: last === undefined ? null : encodeCursor({ createdAt: last.createdAt, id: last.id }) }
      })
```
```ts
// src/features/todos/api/todos.routes.ts
const ListQuery = Schema.toStandardSchemaV1(Schema.Struct({
  q: Schema.optional(Schema.String),
  status: Schema.optional(Schema.Literals(["all", "open", "done"])),
  cursor: Schema.optional(Schema.Union([Schema.Literal(""), PageCursor])),
  pageSize: Schema.optional(Schema.FiniteFromString.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)))
}))
```

## 9. The owner, and a repeated write
- Each query has the owner in its `where`: a read, an update and a delete. The owner is the user id of the session. An id from the client never selects a row alone.
- A repeated write makes no second row. A phone sends a request again after a lost connection.
- Each `POST` that makes a row checks the header `Idempotency-Key`: see `WriteHeader` in part 1. Hono gives each header name in lower case. The table has the column `idempotencyKey` and a `unique` constraint on the owner and the key: see part 7.
- The insert has `onConflictDoUpdate` on that constraint. On a repeat, the update changes nothing, and `returning` gives the row of the first request. The client gets the same answer two times.
- A write of many rows gives each row its own key: the key of the request and the position of the row.
```ts
// ❌ the id from the client selects the row of each user
db.select(fields).from(todos).where(eq(todos.id, id))
// ✅ the owner and the id
        const rows = yield* db.select(fields).from(todos).where(and(eq(todos.userId, userId), eq(todos.id, id))).limit(1).pipe(Effect.orDie)
// src/features/todos/db/todos.repo.ts
const sameKey = (userId: string) => ({ target: [todos.userId, todos.idempotencyKey], set: { userId } })
// ... in the layer
      const insert = Effect.fn("TodoRepo.insert")(function*(userId: string, row: NewTodo) {
        const rows = yield* db.insert(todos).values(row).onConflictDoUpdate(sameKey(userId)).returning(fields).pipe(Effect.orDie)
        return rows[0]!
      })
// src/features/todos/api/todos.service.ts
const toRows = (userId: string, key: string, titles: ReadonlyArray<string>) =>
  titles.map((title, position): NewTodo => ({ userId, title: title.trim(), idempotencyKey: `${key}:${position}` }))
```

## 10. Sign-in on the server
- The library is Better Auth, with its Expo plugin `expo()`. The one provider is Google. The shared file `src/server/auth.ts` has the settings.
- Better Auth is mounted in the Hono app: `.all("/api/auth/*", ...)` in `src/server/index.ts`, after `withAuth` and before `withSession`. See step 4 of "The shared files, before other work".
- `withAuth` makes one auth instance for each request, with a database client of that request. Never make an auth instance at the top level of a file: a Worker cannot keep a database connection between two requests.
- `withSession` is the one middleware that puts the session in the context of each request: `c.var.user` and `c.var.session`. A request with no session gets a 401. A router never reads the session cookie.
- Google sign-in: the app sends the ID token of the native Google SDK to `/api/auth`. `clientId` is the list of the client ids of the three platforms, so the Worker accepts the ID token of each platform.
```ts
// src/server/auth.ts, in `authOptions`
    database: drizzleAdapter(drizzle({ client: pool }), { provider: "pg", schema }),
    socialProviders: {
      google: {
        clientId: [process.env.GOOGLE_WEB_CLIENT_ID as string, process.env.GOOGLE_IOS_CLIENT_ID as string, process.env.GOOGLE_ANDROID_CLIENT_ID as string],
        clientSecret: process.env.GOOGLE_CLIENT_SECRET as string
      }
    },
    plugins: [expo()],
    trustedOrigins: [process.env.APP_SCHEME as string],
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      backgroundTasks: { handler: waitUntil }
    }
```
The Worker settings of Better Auth:
- `wrangler.jsonc` has `"compatibility_flags": ["nodejs_compat"]`. Better Auth reads each setting from `process.env`.
- The `vars` of `wrangler.jsonc` have `BETTER_AUTH_URL` (the address of the Worker), `APP_SCHEME` (the `scheme` of `app.json` with `://`, for example `"myapp://"`), `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID` and `GOOGLE_ANDROID_CLIENT_ID`.
- `BETTER_AUTH_SECRET` and `GOOGLE_CLIENT_SECRET` are secrets. Set each with the command. The local values are in `.dev.vars`. Run `bunx wrangler types` after each change of `wrangler.jsonc` or `.dev.vars`.
- `ipAddressHeaders` is `cf-connecting-ip`: a request to a Worker has the address of the client in that header. `backgroundTasks` has `waitUntil` of `cloudflare:workers`: work that is not critical runs after the answer.
```sh
bunx wrangler secret put BETTER_AUTH_SECRET && bunx wrangler secret put GOOGLE_CLIENT_SECRET
```

## Review checklist
The check holds each other rule of this skill. It cannot check these items. Check them by hand. Reject the change if an item is true.
1. The check does not exit with 0.
2. The change turns off a check for a whole file (`/* eslint-disable */`), changes a limit, or removes a rule from `eslint.worker.js`, `eslint.config.js` or `tsconfig.json`.
3. A router has a business rule: a condition on data that is not the conversion of a result to an answer.
4. A repository has a business rule or a check of the input.
5. A row type is written by hand.
6. Two or more writes that belong together are not in one `repo.atomic(...)`.
7. A method runs a query one time for each item.
8. A secret is not read with `Config.Redacted`, or `.gitignore` does not have `.dev.vars*` and `.wrangler/`.
9. A shared file is not the same as its file in `assets/`.
10. The service layer of a new feature is not in the live layer of `src/server/index.ts`.
11. An expected failure is raised with `Effect.die`.
12. An input schema has a field that the client cannot set, or the owner comes from the input.
13. A rule on the data has no constraint in the database, or a list query has no index for its `where` and its `order by`.
14. A list has no maximum page size, or its sort order has no tie-breaker.
15. A `POST` that makes a row has no key, or its table has no `unique` constraint on the owner and the key.
16. A column that the app reads is renamed or removed, a file in `drizzle/` is written by hand, or a migration that ran is changed.
