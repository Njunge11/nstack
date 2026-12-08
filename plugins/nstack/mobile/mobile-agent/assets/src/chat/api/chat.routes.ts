import { sValidator } from "@hono/standard-validator"
import { getAgentByName } from "agents"
import { Effect, Schema } from "effect"
import { Hono } from "hono"
import type { AppEnv } from "../../server/runtime"
import { type ChatNotFound, ChatService, PageCursor } from "./chat.service"

const IdParam = Schema.toStandardSchemaV1(Schema.Struct({ id: Schema.NonEmptyString }))
const ListQuery = Schema.toStandardSchemaV1(Schema.Struct({
  cursor: Schema.optional(Schema.Union([Schema.Literal(""), PageCursor])),
  pageSize: Schema.optional(Schema.FiniteFromString.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)))
}))
const WriteHeader = Schema.toStandardSchemaV1(Schema.Struct({
  "idempotency-key": Schema.NonEmptyString.check(Schema.isMaxLength(200))
}))
const NewChat = Schema.toStandardSchemaV1(Schema.Struct({ topic: Schema.optional(Schema.NonEmptyString.check(Schema.isMaxLength(255))) }))
const PushToken = Schema.toStandardSchemaV1(Schema.Struct({ token: Schema.NonEmptyString.check(Schema.isMaxLength(255)) }))

const notFoundAsNull = <A, R>(effect: Effect.Effect<A, ChatNotFound, R>) =>
  effect.pipe(Effect.catchTag("ChatNotFound", () => Effect.succeed(null)))

export const chats = new Hono<AppEnv<ChatService>>()
  .get("/", sValidator("query", ListQuery), async (c) => {
    const query = c.req.valid("query")
    const page = await c.var.run(ChatService.use((service) => service.list(c.var.user.id, query)))
    return c.json(page, 200)
  })
  // The row is made first. The app connects to the Durable Object with the id of the row.
  // With a topic, the answer is the chat of that topic: the first request makes it.
  .post("/", sValidator("header", WriteHeader), sValidator("json", NewChat), async (c) => {
    const key = c.req.valid("header")["idempotency-key"]
    const { topic } = c.req.valid("json")
    const chat = await c.var.run(ChatService.use((service) => service.create(c.var.user.id, key, topic)))
    return c.json(chat, 201)
  })
  // The row is removed first. Then the Durable Object removes the messages.
  .delete("/:id", sValidator("param", IdParam), async (c) => {
    const { id } = c.req.valid("param")
    const chat = await c.var.run(ChatService.use((service) => service.remove(c.var.user.id, id)).pipe(notFoundAsNull))
    if (chat === null) {
      return c.json({ message: "Chat not found" }, 404)
    }
    const agent = await getAgentByName(c.env.ChatAgent, chat.id)
    await agent.destroy()
    return c.json(chat, 200)
  })
  .post("/push-token", sValidator("json", PushToken), async (c) => {
    const { token } = c.req.valid("json")
    await c.var.run(ChatService.use((service) => service.addPushToken(c.var.user.id, token)))
    return c.json({ token }, 201)
  })
