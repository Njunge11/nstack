import { RuleTester } from "oxlint/plugins-dev"
import { describe, it } from "vitest"

import plugin from "./plugin.js"

RuleTester.describe = describe
RuleTester.it = it

// The rule reads TypeScript files.
new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } }).run("traced-exports", plugin.rules["traced-exports"], {
  valid: [
    'export const { greeting } = traced("hello.service", { async greeting(db) { return 1 } })',
    "export const LIMIT = 20",
    "export type Greeting = { text: string }",
    "export interface Row { id: number }",
    'export type { Db } from "@/server/db"',
    "async function helper() {}\nexport const { a } = traced(\"x.service\", { a: () => helper() })",
  ],
  invalid: [
    { code: "export async function greeting(db) {}", errors: [{ messageId: "untraced" }] },
    { code: "export const greeting = async (db) => 1", errors: [{ messageId: "untraced" }] },
    { code: "export const greeting = function () {}", errors: [{ messageId: "untraced" }] },
    { code: "export default async function () {}", errors: [{ messageId: "untraced" }] },
    { code: "async function greeting() {}\nexport { greeting }", errors: [{ messageId: "untraced" }] },
    { code: 'export { greeting } from "./other"', errors: [{ messageId: "untraced" }] },
    { code: 'export * from "./other"', errors: [{ messageId: "untraced" }] },
    { code: "export class Service {}", errors: [{ messageId: "untraced" }] },
    { code: "export const { a } = wrap({ a: () => 1 })", errors: [{ messageId: "untraced" }] },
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
    'new Hono().post("/", validate("json", newGreeting), (c) => add(c.var.db, c.req.valid("json")))',
    'new Hono().get("/", (c) => c.json({ text: "hi" }))',
    'const id = c.req.header("X-Request-Id")',
  ],
  invalid: [
    { code: "const body = await c.req.json()", errors: [{ messageId: "raw" }] },
    { code: 'const q = c.req.query("q")', errors: [{ messageId: "raw" }] },
    { code: 'const id = c.req.param("id")', errors: [{ messageId: "raw" }] },
    { code: "const form = await c.req.parseBody()", errors: [{ messageId: "raw" }] },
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
