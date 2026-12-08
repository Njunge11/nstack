import { Context, Effect, Layer, Schema } from "effect"
import type { Chat } from "../../db/schema"
import { ExpoPush, type ExpoPushError, type PushMessage } from "../../server/push/ExpoPush"
import { type ChatCursor, ChatRepo } from "../db/chat.repo"

export class ChatNotFound extends Schema.TaggedError<ChatNotFound>()("ChatNotFound", {
  id: Schema.String
}) {}

export const PageCursor = Schema.StringFromBase64Url.pipe(
  Schema.decodeTo(Schema.fromJsonString(Schema.Struct({ lastMessageAt: Schema.DateFromMillis, id: Schema.String })))
)
const encodeCursor = Schema.encodeSync(PageCursor)

const defaultPageSize = 20
const maxPageSize = 100

export type ChatPage = { readonly items: ReadonlyArray<Chat>; readonly nextCursor: string | null }
type ListQuery = { readonly cursor?: ChatCursor | "" | undefined; readonly pageSize?: number | undefined }

const logPushFailure = (error: ExpoPushError) => Effect.logWarning("push failed", { status: error.status })

export class ChatService extends Context.Service<ChatService, {
  list(userId: string, query: ListQuery): Effect.Effect<ChatPage>
  get(userId: string, id: string): Effect.Effect<Chat, ChatNotFound>
  /** Makes the row. The id of the row is the name of the Durable Object. */
  /** With a topic, the chat of that topic: each request for the same topic gives the same chat. */
  create(userId: string, key: string, topic?: string): Effect.Effect<Chat>
  /** Removes the row. The router removes the messages after it. */
  remove(userId: string, id: string): Effect.Effect<Chat, ChatNotFound>
  /** The user of a chat, for the Durable Object of that chat. */
  owner(id: string): Effect.Effect<string, ChatNotFound>
  /** The time of the newest message, from the Durable Object of the chat. It gives the chat, or nothing when a newer time is stored. Safe to repeat. */
  touch(id: string, lastMessageAt: Date): Effect.Effect<Chat | undefined>
  /** The title that the model wrote, from the Durable Object of the chat. It writes only when the chat has no title. */
  name(id: string, title: string): Effect.Effect<void>
  addPushToken(userId: string, token: string): Effect.Effect<void>
  /** A push to each device of the user. A fault of the push service is a log. */
  push(userId: string, message: PushMessage): Effect.Effect<void>
}>()("app/chat/ChatService") {
  static readonly layerNoDeps = Layer.effect(
    ChatService,
    Effect.gen(function*() {
      const repo = yield* ChatRepo
      const expoPush = yield* ExpoPush

      const list = Effect.fn("ChatService.list")(function*(userId: string, query: ListQuery) {
        const size = Math.min(query.pageSize || defaultPageSize, maxPageSize)
        const items = yield* repo.list(userId, query.cursor || undefined, size)
        const last = items.at(size - 1)
        return { items, nextCursor: last === undefined ? null : encodeCursor({ lastMessageAt: last.lastMessageAt, id: last.id }) }
      })

      const get = Effect.fn("ChatService.get")(function*(userId: string, id: string) {
        const chat = yield* repo.findById(userId, id)
        if (chat === undefined) {
          return yield* new ChatNotFound({ id })
        }
        return chat
      })

      const create = Effect.fn("ChatService.create")(function*(userId: string, key: string, topic?: string) {
        return yield* repo.insert(userId, { userId, idempotencyKey: key, topic })
      })

      const remove = Effect.fn("ChatService.remove")(function*(userId: string, id: string) {
        const chat = yield* repo.remove(userId, id)
        if (chat === undefined) {
          return yield* new ChatNotFound({ id })
        }
        return chat
      })

      const owner = Effect.fn("ChatService.owner")(function*(id: string) {
        const row = yield* repo.findOwner(id)
        if (row === undefined) {
          return yield* new ChatNotFound({ id })
        }
        return row.userId
      })

      const touch = Effect.fn("ChatService.touch")(function*(id: string, lastMessageAt: Date) {
        return yield* repo.touch(id, lastMessageAt)
      })

      const name = Effect.fn("ChatService.name")(function*(id: string, title: string) {
        yield* repo.setTitle(id, title)
      })

      const addPushToken = Effect.fn("ChatService.addPushToken")(function*(userId: string, token: string) {
        yield* repo.saveToken(userId, token)
      })

      const push = Effect.fn("ChatService.push")(function*(userId: string, message: PushMessage) {
        const tokens = yield* repo.tokens(userId)
        if (tokens.length === 0) {
          return
        }
        yield* expoPush.send(tokens, message).pipe(Effect.catchTag("ExpoPushError", logPushFailure))
      })

      return ChatService.of({ list, get, create, remove, owner, touch, name, addPushToken, push })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide([ChatRepo.layer, ExpoPush.layer]))
}
