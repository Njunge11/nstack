---
name: mobile-tests
description: How the tests of an Expo app with a Cloudflare Worker backend (Hono, Effect, Drizzle, Better Auth) are written. The only way. Two kinds of test only - a backend test of a route, with Vitest in the Worker runtime on a PGlite server, and an end-to-end test, a Maestro flow on an Android emulator. Three cases only - the happy path, the errors, the guardrails. It gives the test setup, the sign-in of a test, the fake of a third-party service, the test clock, what a test asserts and what it replaces, the data and the user of a flow, the run of the flows on the real Worker, and the review checklist. Use it before a test of such an app is written, changed, reviewed or planned - a backend test, an API test, a route test, an end-to-end test, an e2e test, a Maestro flow, a fake, a mock, the test setup, a test that fails on and off - and when the developer asks to prove that a feature works. It is not for the chat agent - nothing of the agent has a test.
---

# Tests
Two kinds of test only: a backend test and an end-to-end test. Three cases only: the happy path, the errors, the guardrails. No test of anything that needs a model: no test sends a chat message, calls a tool or uses a mock model.

## The shared files, before other work
A **shared file** is a file that each project needs one time. Each shared file is a complete file in the `assets/` folder of this skill, at its path in the project. Never write a shared file by hand. Never change a shared file.
```
vitest.config.mts            the test config: the Worker runtime, the database binding, the PGlite server
eslint.tests.js              the lint rules of this skill
test/pglite-server.ts        the start of the PGlite server, with each migration of `drizzle/`
test/sign-in.ts              `signIn` of a backend test, and `e2e`, the route that makes the user of a flow
test/worker.ts               `testApp` and `TestDb`
test/e2e-tools.ts            `findTools`: the build and a run find the Android SDK, Maestro and the emulator. The options of the CI
test/e2e-build.ts            the build of the app for the flows
test/e2e.ts                  one run of the flows
.maestro/config.yaml         the config of the flows
.maestro/sign-in.js          the user of a flow
src/api/launch-session.ts    `readLaunchSession`: the app reads the session of a flow
app.config.ts                the build for the flows permits HTTP to the Worker of the run
```
First, run the copy command of the skill `mobile-backend` in the root of the project: this skill uses the newest `withAuth`, `withSession`, `withRuntime` and `Db`, and the sign-in wiring of that skill. Then do these steps in the root of the project, before other work.
1. Copy each shared file. The command copies each shared file over an old version of the project. It copies `app.config.ts` only when the project has none.
2. Install the packages of the shared files.
3. Give the lint rules to `eslint.config.js`: the last entry of its `defineConfig` list is `...require("./eslint.tests.js")`.
4. An `app.config.ts` that was in the project and has no `EXPO_PUBLIC_E2E`: read the shared file, and add its `e2ePlugins` entry to the `plugins` of the project file.
5. Give `android.package` to `app.json`. It is the `appId` of each flow.
6. In `src/api/auth-client.ts`, call `readLaunchSession` before `createAuthClient`. Its argument is the `storagePrefix` of `expoClient`.
7. Write the fake of each module of a third-party service (part 3), and the Worker of the run (part 6).
```sh
rsync -rc --exclude app.config.ts "${CLAUDE_SKILL_DIR}/assets/" . && rsync --ignore-existing "${CLAUDE_SKILL_DIR}/assets/app.config.ts" .
bun add -d vitest @cloudflare/vitest-plugin "@effect/vitest@$(node -p "require('./node_modules/effect/package.json').version")" @electric-sql/pglite @electric-sql/pglite-socket && bun add react-native-launch-arguments "expo-build-properties@$(node -p "require('expo/bundledNativeModules.json')['expo-build-properties']")"
grep -q eslint.tests eslint.config.js || perl -0pi -e 's/,?\s*\]\);?\s*$/,\n  ...require(".\/eslint.tests.js")\n])\n/' eslint.config.js
```
```ts
// src/api/auth-client.ts
import { readLaunchSession } from "./launch-session"
readLaunchSession("proof")
```

## Words
- **Backend test**: it sends a request to an entry point, then asserts the answer and the stored state.
- **End-to-end test**: it uses the built app through its screens, as a person does. It is a **flow**: one YAML file that Maestro runs.
- **Entry point**: the place where a request enters the backend. It is a route.
- **Answer**: what the entry point returns: the status and the body.
- **Stored state**: the data that the backend keeps after the request.
- **Third-party service**: a system that we do not run and that the backend calls over the network. Examples: payments, email, SMS, push, a sign-in provider. Its code is one module class in `src/server/<name>/<Class>.ts`.
- **Fake**: a small working implementation that we write to stand in for one third-party service. It keeps in memory what it receives. A test can tell it to return an error or to give no answer.
- **Test layer**: an Effect layer that a test gives in the place of a layer of the Worker.
- **Test clock**: `TestClock` of `effect/testing`. It is the clock of each backend test.
- **Test app**: the Hono app of a backend test: `testApp` with the router of the feature.
- **Run**: one start of `bun test/e2e.ts`. It runs each flow on the Android emulator.
- **Worker of the run**: `test/e2e-worker.ts`, the Worker that the app calls during a run.
- **The check**: the three commands `bunx tsc --noEmit`, `bunx expo lint` and `bunx vitest run`.

## The check
The work is done only when each of the three commands exits with 0. Run the check before you say that the work is done. In a project with no backend test, `bunx vitest run` exits with 0: `passWithNoTests` of `vitest.config.mts`. `bunx expo lint` refuses each fault of this skill that `eslint.tests.js` has a message for, and its message says what to write.
- Fix each finding in the code. Never turn off a rule. Never add a disable comment.
- Code that was in the project before the task and that fails the check is corrected in the same change. Never ask if you must correct it. Never end the work with a failed check.
- A change of a flow, or of a screen that a flow uses, also needs a run that exits with 0: see part 6.

## The files
```
src/features/<feature>/api/<feature>.routes.test.ts   the backend tests of the feature
src/features/<feature>/e2e/<scenario>.yaml            one flow
src/features/<feature>/e2e/<scenario>.js              the data of that flow
test/fakes/<Class>.ts                                 the fake of one third-party service
test/e2e-worker.ts                                    the Worker of the run
```

## 1. The two kinds of test, and the three cases
- No other kind of test exists. A service, a repository, a helper, a component and a hook get no test of their own: a backend test or a flow proves them. `bunx expo lint` refuses a test file with a different name.
- A behavior that a backend test can prove gets a backend test, not a flow.
- Do not write a second test of one behavior at another layer. Do not write a test to raise coverage: coverage shows that a line ran, not that a test checked its result.

Each behavior of the spec gets these tests, and no others:
1. **The happy path.** One test. A valid request, in a start state that the test sets, gives the expected answer and the expected stored state.
2. **The errors.** One test for each error that the entry point can return for this behavior: a record that does not exist, a third-party service that returns an error, a third-party service that gives no answer in the time limit. The test asserts the answer for that error, and the stored state.
3. **The guardrails.** One test for each request that the app must refuse: from a person who is not signed in, from a person who does not own the record, for an action that a rule of the spec forbids. The test asserts the refusal, and that the stored state is the same as before the request.

The guardrails of a route. Each one that the route has gets one test:
- An input that fails the check: the answer is 400, and nothing is stored.
- A row of a different owner: the answer is 404, and the row is the same as before.
- A page size above the maximum: the answer has the maximum number of rows.
- A repeated write: the second request with the same `Idempotency-Key` gets the same status, and one row is stored.

No test makes a real third-party service fail. The test tells the fake to return the error or to give no answer.

## 2. A backend test
- A test sends a request to a route with `app.request(path, init, env)` of the test app. `env` of `cloudflare:workers` has the bindings. Then it asserts the answer and the stored state.
- The test runs in the Worker runtime: `cloudflareTest` in `vitest.config.mts` reads `wrangler.jsonc`. `remoteBindings: false`: no binding connects to the network.
- The test database is a PGlite server. No PostgreSQL is installed. `globalSetup` starts `test/pglite-server.ts` before the tests: it applies each migration of `drizzle/`, and stops after the tests.
- The Worker connects to it through the database binding, with no change of code: the variable `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` gives `env.HYPERDRIVE.connectionString` the address of the PGlite server. The last word of its name is the name of the binding.
```ts
// vitest.config.mts
process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE ??= "postgres://postgres:postgres@127.0.0.1:5433/postgres"
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      // No binding connects to the network: no test sends a request to a system outside the test machine.
      remoteBindings: false,
      miniflare: { bindings: { BETTER_AUTH_SECRET: "a-secret-for-the-tests-only-0123456789" } }
    })
  ],
  test: {
    globalSetup: ["./test/pglite-server.ts"],
    include: ["src/**/*.routes.test.ts"],
    passWithNoTests: true
// test/pglite-server.ts
  const db = await PGlite.create()
  await migrate(drizzle({ client: db }), { migrationsFolder: "./drizzle" })
  const server = new PGLiteSocketServer({ db, port: Number(url.port), host: url.hostname, maxConnections: 10 })
  await server.start()
```
- A test signs in with the Test Utils plugin: `signIn` of `test/sign-in.ts`. Each call makes a new user with a session, and gives `user` and `headers`. `headers` has the session cookie. No test opens a sign-in screen.
- The Test Utils plugin is only in the test-only auth config of `test/sign-in.ts`. Never add `testUtils()` to `src/server/auth.ts`.
```ts
// test/sign-in.ts
const testAuth = (pool: Pool) => betterAuth({ ...authOptions(pool), plugins: [expo(), testUtils()] })
// ... in `makeUser`
  const ctx = await testAuth(pool).$context
  const test = ctx.test
  const user = await test.saveUser(test.createUser())
  const headers = await test.getAuthHeaders({ userId: user.id })
```
- `TestLayer` is `layerNoDeps` of the service, with the real repository, `TestDb` and the fake of each third-party service that the service uses. `TestDb` is `Db` on the database binding.
- `layer(TestLayer, { buildPerTest: true })` builds `TestLayer` for each test: each test gets its own database client and its own fake.
- The test app is `testApp` with the router of the feature. It has `withAuth`, `withSession` and `withRuntime`, so a request goes through the real session check, and `c.var.run` runs on `TestLayer`.
- Each test is `it.effect`. Import `expect` and `layer` from `@effect/vitest`, never from `vitest`.
```ts
// src/features/todos/api/todos.routes.test.ts
import { expect, layer } from "@effect/vitest"
import { env } from "cloudflare:workers"
import { eq } from "drizzle-orm"
import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { FakeNotifier } from "../../../../test/fakes/Notifier"
import { signIn } from "../../../../test/sign-in"
import { testApp, TestDb } from "../../../../test/worker"
import { todos as todosTable } from "../../../db/schema"
import { Db } from "../../../server/Db"
import { NotifyError } from "../../../server/notify/Notifier"
import { TodoRepo } from "../db/todos.repo"
import { todos } from "./todos.routes"
import { TodoService } from "./todos.service"
// The service and the repository are the real code. The fake stands in for the notify service.
const TestLayer = TodoService.layerNoDeps.pipe(
  Layer.provide(TodoRepo.layer),
  Layer.provideMerge(Layer.mergeAll(TestDb, FakeNotifier.layer))
)
const TodosApp = Effect.map(testApp<TodoService>(), (app) => app.route("/todos", todos))
const json = (headers: Headers, key: string) =>
  new Headers({ Cookie: headers.get("Cookie") as string, "Content-Type": "application/json", "Idempotency-Key": key })
layer(TestLayer, { buildPerTest: true })("the todos routes", (it) => {
  // The happy path.
  it.effect("POST /todos stores the todo and answers 201", () =>
    Effect.gen(function*() {
      const app = yield* TodosApp
      const { headers } = yield* signIn
      yield* TestClock.adjust("1 hour")
      const res = yield* Effect.promise(async () =>
        app.request("/todos", { method: "POST", body: JSON.stringify({ title: "Buy milk" }), headers: json(headers, "key-1") }, env))
      expect(res.status).toBe(201)
      expect(yield* Effect.promise(() => res.json())).toMatchObject({ title: "Buy milk", priority: "normal", completed: false, createdAt: "1970-01-01T01:00:00.000Z" })
      const list = yield* Effect.promise(async () => app.request("/todos", { headers }, env))
      expect(yield* Effect.promise(() => list.json())).toMatchObject({ items: [{ title: "Buy milk" }], nextCursor: null })
    }))
  // An error: a record that does not exist.
  it.effect("GET /todos/:id answers 404 for a todo that does not exist", () =>
    Effect.gen(function*() {
      const app = yield* TodosApp
      const { headers } = yield* signIn
      const res = yield* Effect.promise(async () => app.request("/todos/999999", { headers }, env))
      expect(res.status).toBe(404)
      expect(yield* Effect.promise(() => res.json())).toEqual({ message: "Todo not found" })
    }))
```
The guardrails of the todos routes, in the same file:
```ts
  // A guardrail: a person who is not signed in.
  it.effect("POST /todos answers 401 with no session and stores nothing", () =>
// ... the request has no `Cookie` header
      expect(res.status).toBe(401)
      const list = yield* Effect.promise(async () => app.request("/todos", { headers }, env))
      expect(yield* Effect.promise(() => list.json())).toEqual({ items: [], nextCursor: null })
  // A guardrail: an input that fails the check.
  it.effect("POST /todos answers 400 for an empty title and stores nothing", () =>
// ...
        app.request("/todos", { method: "POST", body: JSON.stringify({ title: "" }), headers: json(headers, "key-1") }, env))
      expect(res.status).toBe(400)
  // A guardrail: a row of a different owner.
  it.effect("POST /todos/:id/follow-up answers 404 for the todo of a different owner and changes nothing", () =>
    Effect.gen(function*() {
      const app = yield* TodosApp
      const owner = yield* signIn
      const other = yield* signIn
      const made = yield* Effect.promise(async () =>
        app.request("/todos", { method: "POST", body: JSON.stringify({ title: "Buy milk" }), headers: json(owner.headers, "key-1") }, env))
      const todo = (yield* Effect.promise(() => made.json())) as { id: number }
      const res = yield* Effect.promise(async () =>
        app.request(`/todos/${todo.id}/follow-up`, { method: "POST", body: JSON.stringify({ title: "Buy bread" }), headers: json(other.headers, "key-1") }, env))
      expect(res.status).toBe(404)
      const ownerList = yield* Effect.promise(async () => app.request("/todos", { headers: owner.headers }, env))
      expect(yield* Effect.promise(() => ownerList.json())).toMatchObject({ items: [{ title: "Buy milk", completed: false }] })
      const otherList = yield* Effect.promise(async () => app.request("/todos", { headers: other.headers }, env))
      expect(yield* Effect.promise(() => otherList.json())).toEqual({ items: [], nextCursor: null })
    }))
  // A guardrail: a page size above the maximum.
  it.effect("GET /todos answers with 100 todos for a page size of 500", () =>
// ... the test stores 101 todos with one request to `/todos/batch`
      const res = yield* Effect.promise(async () => app.request("/todos?pageSize=500", { headers }, env))
      expect(res.status).toBe(200)
      const page = (yield* Effect.promise(() => res.json())) as { items: ReadonlyArray<unknown> }
      expect(page.items).toHaveLength(100)
  // A guardrail: a repeated write.
  it.effect("POST /todos with the same key two times stores one todo", () =>
// ...
      const first = yield* Effect.promise(async () => app.request("/todos", init, env))
      const second = yield* Effect.promise(async () => app.request("/todos", init, env))
      expect(first.status).toBe(201)
      expect(second.status).toBe(201)
      // No route gives the key of a todo: the test reads it with `Db`.
      const db = yield* Db
      const rows = yield* db.select({ key: todosTable.idempotencyKey }).from(todosTable).where(eq(todosTable.userId, user.id))
      expect(rows).toEqual([{ key: "key-1" }])
```

## 3. The fake and the test clock
The fake of a third-party service and the clock of a test are test layers.

**The fake.**
- One third-party service has one fake, and each test uses that fake. The fake is `test/fakes/<Class>.ts`, with the name of the module class.
- The fake stands in at the place where the request leaves our code: the module class. Its layer gives two things: the module class (`Notifier`) with the methods of the fake, and the fake class (`FakeNotifier`) for the test.
- `received` keeps in memory what the fake receives. `failNext` tells the fake to fail the next call.
- An error from the fake has the same form as the error from the real service: the tagged error of the module. An error of the service is `status: 503`. No answer in the time limit is `status: 0, retryable: true`: the real module gives this error after its time limit.
```ts
// test/fakes/Notifier.ts
export class FakeNotifier extends Context.Service<FakeNotifier, {
  /** Each count that `todosCreated` received. */
  readonly received: Array<number>
  /** The next call fails with this error. */
  failNext(error: NotifyError): Effect.Effect<void>
}>()("app/notify/FakeNotifier") {
  static readonly layer = Layer.effectContext(
    Effect.gen(function*() {
      const received: Array<number> = []
      const failure = yield* Ref.make<NotifyError | undefined>(undefined)
      const failNext = Effect.fn("FakeNotifier.failNext")(function*(error: NotifyError) {
        yield* Ref.set(failure, error)
      })
      const todosCreated = Effect.fn("FakeNotifier.todosCreated")(function*(count: number) {
        received.push(count)
        const error = yield* Ref.getAndSet(failure, undefined)
        if (error !== undefined) {
          return yield* error
        }
      })
      return Context.make(FakeNotifier, FakeNotifier.of({ received, failNext })).pipe(
        Context.add(Notifier, Notifier.of({ todosCreated }))
      )
    })
  )
}
```
```ts
// src/features/todos/api/todos.routes.test.ts
  // An error: the third-party service returns an error.
  it.effect("POST /todos/batch stores the todos when the notify service returns an error", () =>
    Effect.gen(function*() {
      const app = yield* TodosApp
      const { headers } = yield* signIn
      const notifier = yield* FakeNotifier
      yield* notifier.failNext(new NotifyError({ status: 503, retryable: false }))
      const res = yield* Effect.promise(async () =>
        app.request("/todos/batch", { method: "POST", body: JSON.stringify({ titles: ["Buy milk", "Call the bank"] }), headers: json(headers, "key-1") }, env))
      expect(res.status).toBe(201)
      expect(notifier.received).toEqual([2])
      const list = yield* Effect.promise(async () => app.request("/todos", { headers }, env))
      expect(yield* Effect.promise(() => list.json())).toMatchObject({ items: [{ title: "Call the bank" }, { title: "Buy milk" }] })
    }))
  // An error: the third-party service gives no answer in the time limit.
      yield* notifier.failNext(new NotifyError({ status: 0, retryable: true }))
```
**The test clock.**
- `it.effect` gives each test the test clock. The route runs on the same clock, because the test app runs on `TestLayer`.
- The test clock starts at 0: `1970-01-01T00:00:00.000Z`. It moves only when the test moves it: `yield* TestClock.adjust("1 hour")`. Never call `TestClock.setTime`: after a jump of years, the request waits until the test stops.
- A service reads the time with `Clock.currentTimeMillis`. Never `new Date()` and never `Date.now()` in a service: no test can set that time.
```ts
// ❌ in the service: the system clock
const createdAt = new Date()
// ✅ src/features/todos/api/todos.service.ts: the clock of Effect
        const createdAt = new Date(yield* Clock.currentTimeMillis)
        return yield* repo.insert(userId, { userId, idempotencyKey: key, title: input.title.trim(), priority: input.priority, createdAt })
```

## 4. Behavior, not implementation
- A backend test calls only entry points. A flow uses only the screens of the app.
- A test asserts only these three things: the answer, the stored state, and what a fake received.
- Read the stored state through an entry point. When no entry point reads that state, read it with `Db`: `yield* Db`, then one query. See the repeated write in part 2.
- Never assert that a function of ours was called.
- A change of the structure of the code that keeps the behavior must break no test. Change a test only when a requirement changes.

What a test replaces:
- **Our own code** (routes, services, repositories, helpers): nothing. The test runs the real code.
- **The database**: the PGlite server. Never a fake of a repository. Never a mock of a query.
- **A third-party service**: always its fake. No test sends a request to a real third-party service.
- **The system clock**: the test clock. No test reads the system clock.

A test replaces nothing else.

## 5. A clear test, a fast test
- One test proves one behavior. The name states the action and the expected result.
- Each value that an assertion checks is set in the body of that test.
- A test body has no `for`, no `while`, no `if`, no `switch` and no ternary.
- An expected value is a literal. It has no operator, no string concatenation and no function call. Each value inside an expected object or an expected list is a literal too: no `expect.any`, no variable. For a value that the test cannot know (an id, a cursor), leave its key out of the expected object and prove it with the next request.
- An assertion gets the real value, not a boolean made from it. Then a failure prints the expected value and the actual value.
- A backend test runs in the test process: `bunx vitest run` starts the Worker runtime and the PGlite server on the test machine.
- No test sends a request to a system outside the test machine.
- No test sleeps: no `sleep`, no `setTimeout`, no `Effect.sleep`, no fixed wait. For time in our code, move the test clock. In a flow, `assertVisible` waits for the element.
- Each test creates the data that it needs. No test uses data that another test created. Each test passes when it runs alone, in any order, and in parallel with the others. `signIn` gives each test a new user, so the rows of one test are not in the answer of another test.
- A test that fails on and off gets its cause fixed. Do not run it again until it passes. Do not add a retry. Do not skip it.

**The ways a test goes wrong.** Each ❌ is the fault. Each ✅ is a line of the tests of part 2 and part 3.
```ts
// ❌ a date: the result depends on the time of the run. The same rule holds for a random value
expect(todo.createdAt.slice(0, 10)).toBe(new Date().toISOString().slice(0, 10))
// ✅ the test moves the test clock, and the expected time is a literal
      yield* TestClock.adjust("1 hour")
      expect(yield* Effect.promise(() => res.json())).toMatchObject({ title: "Buy milk", priority: "normal", completed: false, createdAt: "1970-01-01T01:00:00.000Z" })
// ❌ a loop or a condition: the reader must run the logic to know the result
for (const todo of page.items) {
  if (todo.completed) expect(todo.title).not.toBe("")
}
// ✅ each expected row is written out
      expect(yield* Effect.promise(() => list.json())).toMatchObject({ items: [{ title: "Call the bank" }, { title: "Buy milk" }] })
// ❌ a computed expected value: the operator hides a bug
expect(page.items).toHaveLength(titles.length - 1)
// ✅ a literal
      expect(page.items).toHaveLength(100)
// ❌ an assertion on a boolean: the failure says only "expected true, received false"
expect(notifier.received.includes(2)).toBe(true)
// ✅ the real value: the failure shows the list
      expect(notifier.received).toEqual([2])
// ❌ a check that a function of ours was called: it passes when the row is deleted directly after the write
expect(repo.insert).toHaveBeenCalledWith({ title: "Buy milk" })
// ✅ the stored state, through an entry point
      const list = yield* Effect.promise(async () => app.request("/todos", { headers }, env))
      expect(yield* Effect.promise(() => list.json())).toMatchObject({ items: [{ title: "Buy milk" }], nextCursor: null })
// ❌ a third-party service with fixed return values: the test repeats how the code works inside
vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 503 }))
expect(fetch).toHaveBeenCalledTimes(1)
// ✅ the fake fails, and the test asserts the answer, what the fake received and the stored state
      yield* notifier.failNext(new NotifyError({ status: 503, retryable: false }))
      expect(res.status).toBe(201)
      expect(notifier.received).toEqual([2])
// ❌ a wait: slow, and it fails when the machine is under load
yield* Effect.sleep("1 hour")
// ✅
      yield* TestClock.adjust("1 hour")
// ❌ a value hidden in shared setup: the reader must find where "Buy milk" comes from
beforeEach(() => seedTodo())
expect(page.items[0].title).toBe("Buy milk")
// ✅ the body of the test sets the value that it asserts
        app.request("/todos", { method: "POST", body: JSON.stringify({ title: "Buy milk" }), headers: json(owner.headers, "key-1") }, env))
      expect(yield* Effect.promise(() => ownerList.json())).toMatchObject({ items: [{ title: "Buy milk", completed: false }] })
// ❌ a guardrail that asserts only the refusal
expect(res.status).toBe(404)
// ✅ the refusal, and the stored state is the same as before the request
      expect(res.status).toBe(404)
      const otherList = yield* Effect.promise(async () => app.request("/todos", { headers: other.headers }, env))
      expect(yield* Effect.promise(() => otherList.json())).toEqual({ items: [], nextCursor: null })
```

## 6. An end-to-end test
- The tool is Maestro. A test is a YAML file, and Maestro calls it a flow.
- One flow is one test of one scenario. The flows of a feature are in its `e2e/` folder: `flows` of `.maestro/config.yaml` finds them.
- The app under test is a built app, never Expo Go: `bun test/e2e-build.ts` makes a release build and installs it. The flow starts it with `appId` and `launchApp`. Never `openLink` with an `exp://` address.
- The flows run on an Android emulator. `bun test/e2e-build.ts` and `bun test/e2e.ts` find the Android SDK, Maestro and the emulator with `findTools`: never set `ANDROID_HOME` or the `PATH` for them. When the Android SDK, Maestro or an emulator that runs is missing, the script exits with 1 and one message. Do what the message says, then run the script again. For no emulator, the message gives the command that starts one.
- A flow finds an element by its text: `tapOn: Todos`. A `testID` is only for an element that has no text, for example an icon button. The flow finds it with `id`.
- A flow passes alone, in any order. It never uses the state of a different flow. Maestro runs the flows in an order that is not fixed.
- A flow starts with a reset app: `launchApp` with `clearState: true`.
- A flow stops the app before its scripts: `stopApp` is the first step of `onFlowStart`. `bun test/e2e.ts` turns off the animations of the emulator for the run. Without the two, the clear of `launchApp` starts a timer of Android, and its end kills the new launch on and off: the flow stays on the splash screen.
- A flow makes its own data before it starts: `onFlowStart` runs `.maestro/sign-in.js`, then the data script of the flow.
- The data goes in through the real routes of the Worker, with `http.post` in the data script. Never direct to the database.
- Each `http.post` has a `body`. Maestro refuses a POST that has none: `method POST must have a request body.` A route that takes no input gets `body: JSON.stringify({})`.
- Each flow has its own user: `.maestro/sign-in.js` makes a new user with `POST /e2e/users` and puts the session cookie in `output.session`. Thus no delete between flows is necessary.
- A flow gives its session to the app with launch arguments: `arguments` of `launchApp` has `session`. `readLaunchSession` puts it in the store of the sign-in client. Only a build of `bun test/e2e-build.ts` reads it. No flow signs in through the sign-in screen. Only the flow of the sign-in screen itself has no `session`: it asserts what the screen shows.
- No flow sends a chat message.
```yaml
# src/features/todos/e2e/list-todos.yaml
# A person with two todos sees the two todos on the Todos tab.
appId: com.example.todos
onFlowStart:
  - stopApp
  - runScript: ../../../../.maestro/sign-in.js
  - runScript: list-todos.js
---
- launchApp:
    clearState: true
    arguments:
      session: ${output.session}
- tapOn: Todos
- assertVisible: Buy milk
- tapOn:
    id: refresh_todos
- assertVisible: Call the bank
```
```js
// src/features/todos/e2e/list-todos.js
// The data of the flow `list-todos`: two todos of the user of the flow, made through the route.
const headers = { Cookie: output.session, 'Content-Type': 'application/json' }
http.post(API_URL + '/todos', { headers: { ...headers, 'Idempotency-Key': 'list-todos-1' }, body: JSON.stringify({ title: 'Buy milk' }) })
http.post(API_URL + '/todos', { headers: { ...headers, 'Idempotency-Key': 'list-todos-2' }, body: JSON.stringify({ title: 'Call the bank' }) })
// .maestro/sign-in.js
const response = http.post(API_URL + '/e2e/users', { body: JSON.stringify({}) })
output.session = json(response.body).session
```
```yaml
# .maestro/config.yaml
flows:
  - "*/e2e/*.yaml"
# ❌ a `testID` for an element that has a text
- tapOn:
    id: todos_tab
```
```tsx
// src/features/todos/ui/todos-screen.tsx: an icon button has no text
          <Pressable testID="refresh_todos" onPress={() => void refetch()} style={styles.refresh}>
// src/api/launch-session.ts
  const { session } = LaunchArguments.value<{ session?: string }>()
  if (session) {
    storageAdapter(SecureStore).setItem(`${storagePrefix}_cookie`, getSetCookie(session))
  }
```
**The run.** The backend of a run is the real Worker on the PGlite server, with a fake for each third-party service.
- `test/e2e-worker.ts` is the Worker of the run. It has each router of `src/server/index.ts`. The layer of each service is its `layerNoDeps`, with its real repository and the fake of each third-party service. `e2e` is before `withAuth`.
- A new feature adds two lines to it: its service layer, and its `.route(...)`.
- `bun test/e2e.ts` starts the PGlite server and the Worker of the run, turns off the animations of the emulator, runs each flow with Maestro, turns the animations on again, and stops the two. It exits with 0 only when each flow passes. With the path of one flow as its argument, it runs that flow alone.
- The build and a run have three options for the CI. Each option is an environment variable that the skill `mobile-ci` sets: `E2E_DEVICE` is the serial of the emulator, `E2E_API_PORT` is the port of the Worker of the run, and `E2E_DB_PORT` is the port of the PGlite server. With no option, the build and a run use the first emulator that runs, the port 8787 and the port 5434.
```ts
// test/e2e-worker.ts
export { ChatAgent } from "../src/server/index"
// The Worker of an end-to-end run: the real routes, services and repositories,
// with the fake of each third-party service.
const e2eLayer = (env: Env) =>
  Layer.mergeAll(
    TodoService.layerNoDeps.pipe(Layer.provide([TodoRepo.layer, FakeNotifier.layer])),
    ChatService.layerNoDeps.pipe(Layer.provide([ChatRepo.layer, FakeExpoPush.layer]))
  ).pipe(Layer.provide(Db.layer(env.HYPERDRIVE.connectionString)))
const app = new Hono<AppEnv<TodoService | ChatService>>()
  .route("/e2e", e2e)
  .use(withAuth)
  .all("/api/auth/*", (c) => c.var.auth.handler(c.req.raw))
  .use(withSession)
  .use(withRuntime(e2eLayer))
  .route("/todos", todos)
  .route("/chats", chats)
export default app
```
```sh
bun test/e2e-build.ts                               # after each change of the app. With no emulator, its message gives the start command
bun test/e2e.ts                                     # each flow
bun test/e2e.ts src/features/todos/e2e/list-todos.yaml    # one flow alone
```

## Review checklist
Reject the test if an item is true.
1. It reads the system clock (`new Date()`, `Date.now()`), or its result depends on a random value.
2. Its body has a `for`, a `while`, an `if`, a `switch` or a ternary.
3. An expected value has an operator, a string concatenation or a function call.
4. It asserts a boolean made from a value, not the value.
5. It asserts that a function of ours was called.
6. It replaces our own code (a route, a service, a repository, a helper) with a mock, a stub or a fake.
7. It sends a request to a real third-party service.
8. It replaces a third-party service with fixed return values set in the test, not with the one fake of that service.
9. It calls a function that is not an entry point: a private function, a service, a repository or a helper.
10. It sleeps: a `sleep`, a `setTimeout` or a fixed wait.
11. It uses data that another test created, or it fails when it runs alone, in another order, or in parallel.
12. It covers more than one behavior, or its name does not state the action and the expected result.
13. A value that an assertion checks is set outside the test body.
14. It has a retry, a second run or a skip in place of a fix for a failure that occurs on and off.
15. It is a flow of a behavior that a backend test can prove.
16. It is a second test of one behavior at another layer, or it exists to raise coverage.
17. An error that the entry point can return has no test, or a request that the app must refuse has no test.
18. A guardrail test does not assert that the stored state is the same as before the request.
19. A route has no test for one of its guardrails: an input that fails the check, a row of a different owner, a page size above the maximum, a repeated write.
20. It is a test of the agent: of `src/chat/`, of a tool, or of something that needs a model. Or a flow sends a chat message.
21. A flow does not start with `launchApp` and `clearState: true`, or `stopApp` is not the first step of its `onFlowStart`, or it has no user of its own, or its data does not go in through a route.
22. A flow finds an element that has a text by its `id`.
23. A service reads the time with `new Date()` or `Date.now()`.
24. A shared file is not the same as its file in `assets/`, or the check does not exit with 0.
