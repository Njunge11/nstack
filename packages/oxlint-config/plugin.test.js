import { RuleTester } from "oxlint/plugins-dev"
import { describe, it } from "vitest"

import plugin from "./plugin.js"

RuleTester.describe = describe
RuleTester.it = it

// The rules read TypeScript files.
const service = { filename: "src/features/hello/service.ts" }
const spanned = (head, label, inputs) =>
  `export async function ${head} { return span("${label}", ${inputs}, async () => 1) }`

new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } }).run("traced-exports", plugin.rules["traced-exports"], {
  valid: [
    { ...service, code: spanned("greeting(db: Db)", "hello.service.greeting", "{ db }") },
    { ...service, code: spanned("add(db: Db, input: NewGreeting)", "hello.service.add", "{ db, input }") },
    { ...service, code: spanned("list(db: Db, page = 1)", "hello.service.list", "{ db, page }") },
    { ...service, code: spanned("count()", "hello.service.count", "{}") },
    { filename: "src/features/hello/repo.ts", code: spanned("firstGreeting(db: Db)", "hello.repo.firstGreeting", "{ db }") },
    { ...service, code: "export const LIMIT = 20" },
    { ...service, code: "export type Greeting = { text: string }" },
    { ...service, code: 'export type { Db } from "@/server/db"' },
    { ...service, code: "function helper() { return 1 }\n" + spanned("a()", "hello.service.a", "{}") },
  ],
  invalid: [
    { ...service, code: "export async function greeting(db: Db) { return 1 }", errors: [{ messageId: "notSpanned" }] },
    { ...service, code: 'export async function greeting(db: Db) { log(); return span("hello.service.greeting", { db }, async () => 1) }', errors: [{ messageId: "notSpanned" }] },
    { ...service, code: spanned("greeting(db: Db)", "hello.service.greet", "{ db }"), errors: [{ messageId: "wrongName" }] },
    { filename: "src/features/hello/repo.ts", code: spanned("firstGreeting(db: Db)", "hello.service.firstGreeting", "{ db }"), errors: [{ messageId: "wrongName" }] },
    { ...service, code: spanned("add(db: Db, input: NewGreeting)", "hello.service.add", "{ db }"), errors: [{ messageId: "missingInput" }] },
    { ...service, code: spanned("add(db: Db)", "hello.service.add", "{ db, extra }"), errors: [{ messageId: "unknownInput" }] },
    { ...service, code: spanned("add(db: Db, input: NewGreeting)", "hello.service.add", "{ db, input: other }"), errors: [{ messageId: "missingInput" }, { messageId: "unknownInput" }] },
    { ...service, code: spanned("add({ text }: NewGreeting)", "hello.service.add", "{}"), errors: [{ messageId: "unnamedParam" }] },
    { ...service, code: "export const greeting = async (db) => 1", errors: [{ messageId: "notFunction" }] },
    { ...service, code: "export default async function () {}", errors: [{ messageId: "notFunction" }] },
    { ...service, code: "async function greeting() {}\nexport { greeting }", errors: [{ messageId: "notFunction" }] },
    { ...service, code: 'export * from "./other"', errors: [{ messageId: "notFunction" }] },
    { ...service, code: "export class Service {}", errors: [{ messageId: "notFunction" }] },
    { ...service, code: "export const { a } = wrap({ a: () => 1 })", errors: [{ messageId: "notFunction" }] },
  ],
})

new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } }).run(
  "derived-types",
  plugin.rules["derived-types"],
  {
    valid: [
      "type Greeting = typeof greetings.$inferSelect",
      "type NewGreeting = z.infer<typeof newGreeting>",
      'type Text = Pick<Greeting, "text">',
      "async function rename(db: Db, input: NewGreeting) { return { ok: true } }",
      "const app = new Hono<Env>()",
    ],
    invalid: [
      { code: "interface Greeting { text: string }", errors: [{ messageId: "handWritten" }] },
      { code: "type Greeting = { text: string }", errors: [{ messageId: "handWritten" }] },
      { code: "type G = Greeting & { extra: number }", errors: [{ messageId: "handWritten" }] },
      { code: "async function rename(db: Db, input: { text: string }) {}", errors: [{ messageId: "handWritten" }] },
      { code: "const rows: { id: number }[] = []", errors: [{ messageId: "handWritten" }] },
    ],
  },
)

const ts = { languageOptions: { parserOptions: { lang: "ts" } } }

new RuleTester(ts).run("validated-input", plugin.rules["validated-input"], {
  valid: [
    'new Hono().post("/", zValidator("json", newGreeting, rejectInvalid), (c) => add(c.var.db, c.req.valid("json")))',
    'new Hono().get("/", (c) => c.json({ text: "hi" }))',
    'const id = c.req.header("X-Request-Id")',
  ],
  invalid: [
    { code: "const body = await c.req.json()", errors: [{ messageId: "raw" }] },
    { code: 'const q = c.req.query("q")', errors: [{ messageId: "raw" }] },
    { code: 'const id = c.req.param("id")', errors: [{ messageId: "raw" }] },
    { code: "const form = await c.req.parseBody()", errors: [{ messageId: "raw" }] },
    { code: 'zValidator("json", newGreeting)', errors: [{ messageId: "hook" }] },
    { code: 'zValidator("json", newGreeting, (r) => r)', errors: [{ messageId: "hook" }] },
    { code: 'import { validator } from "hono/validator"', errors: [{ messageId: "otherValidator" }] },
    { code: 'import { sValidator } from "@hono/standard-validator"', errors: [{ messageId: "otherValidator" }] },
  ],
})

new RuleTester(ts).run("no-catch", plugin.rules["no-catch"], {
  valid: ['new Hono().get("/", async (c) => c.json({ text: await greeting(c.var.db) }))'],
  invalid: [
    { code: "try { await add() } catch (e) { console.log(e) }", errors: [{ messageId: "caught" }] },
    { code: "await add().catch(() => null)", errors: [{ messageId: "caught" }] },
  ],
})

new RuleTester(ts).run("checked-response", plugin.rules["checked-response"], {
  valid: ["const run = () => call(api.hello.$get())"],
  invalid: [
    { code: "const res = await api.hello.$get(); return res.json()", errors: [{ messageId: "unchecked" }] },
  ],
})

new RuleTester(ts).run("no-function-factories", plugin.rules["no-function-factories"], {
  valid: [
    'export async function greeting(db) { return span("hello.service.greeting", { db }, async () => 1) }',
    "export function useGreeting() { return useQuery({ queryKey: ['hello'], queryFn: () => call(api.hello.$get()) }) }",
    'export const hello = new Hono().get("/", async (c) => c.json({ text: 1 }))',
    "const names = rows.map((row) => row.name)",
    "function total(rows) { return { sum: rows.length, label: 'x' } }",
    "function helper() { return 1 }\nfunction run() { return helper() }",
  ],
  invalid: [
    { code: "function a() { return function b() {} }", errors: [{ messageId: "returnsFunction" }] },
    { code: "function a() { return () => 1 }", errors: [{ messageId: "returnsFunction" }] },
    { code: "const a = () => () => 1", errors: [{ messageId: "returnsFunction" }] },
    { code: "function a() { function b() {} return b }", errors: [{ messageId: "returnsFunction" }] },
    { code: "function a() { const b = () => 1; return b }", errors: [{ messageId: "returnsFunction" }] },
    { code: "function c() { return { x() {}, y: () => 1 } }", errors: [{ messageId: "returnsFunctions" }] },
    { code: "const c = () => ({ run() {} })", errors: [{ messageId: "returnsFunctions" }] },
    { code: "function c() { function x() {} return { x } }", errors: [{ messageId: "returnsFunctions" }] },
  ],
})
