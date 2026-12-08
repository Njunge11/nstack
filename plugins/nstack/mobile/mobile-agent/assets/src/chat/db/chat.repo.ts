import { and, desc, eq, isNull, lt, lte, or } from "drizzle-orm"
import { Context, Effect, Layer } from "effect"
import { type Chat, type NewChat, chats, pushTokens } from "../../db/schema"
import { Db } from "../../server/Db"

export type ChatCursor = Pick<Chat, "lastMessageAt" | "id">

const fields = { id: chats.id, topic: chats.topic, title: chats.title, lastMessageAt: chats.lastMessageAt }

// A repeated write: the update changes nothing, and `returning` gives the row of the first request.
const sameKey = (userId: string) => ({ target: [chats.userId, chats.idempotencyKey], set: { userId } })

// A chat with a topic: a later request for the same topic gives the row of the first request.
const sameTopic = (userId: string) => ({ target: [chats.userId, chats.topic], set: { userId } })

// The sort order is `lastMessageAt`, then `id`. `id` is the tie-breaker.
const after = (cursor: ChatCursor) =>
  or(lt(chats.lastMessageAt, cursor.lastMessageAt), and(eq(chats.lastMessageAt, cursor.lastMessageAt), lt(chats.id, cursor.id)))

export class ChatRepo extends Context.Service<ChatRepo, {
  list(userId: string, cursor: ChatCursor | undefined, limit: number): Effect.Effect<ReadonlyArray<Chat>>
  findById(userId: string, id: string): Effect.Effect<Chat | undefined>
  insert(userId: string, row: NewChat): Effect.Effect<Chat>
  remove(userId: string, id: string): Effect.Effect<Chat | undefined>
  /** Only the Durable Object of the chat calls this. Its name is the id of the row. */
  findOwner(id: string): Effect.Effect<{ readonly userId: string } | undefined>
  /** Only the Durable Object of the chat calls this. It writes the time only when no newer time is stored. */
  touch(id: string, lastMessageAt: Date): Effect.Effect<Chat | undefined>
  /** Only the Durable Object of the chat calls this. It writes the title only when the chat has no title. */
  setTitle(id: string, title: string): Effect.Effect<void>
  saveToken(userId: string, token: string): Effect.Effect<void>
  tokens(userId: string): Effect.Effect<ReadonlyArray<string>>
}>()("app/chat/ChatRepo") {
  static readonly layer = Layer.effect(
    ChatRepo,
    Effect.gen(function*() {
      const db = yield* Db

      const list = Effect.fn("ChatRepo.list")(function*(userId: string, cursor: ChatCursor | undefined, limit: number) {
        return yield* db.select(fields).from(chats).where(and(eq(chats.userId, userId), cursor ? after(cursor) : undefined)).limit(limit).orderBy(desc(chats.lastMessageAt), desc(chats.id)).pipe(Effect.orDie)
      })

      const findById = Effect.fn("ChatRepo.findById")(function*(userId: string, id: string) {
        const rows = yield* db.select(fields).from(chats).where(and(eq(chats.userId, userId), eq(chats.id, id))).limit(1).pipe(Effect.orDie)
        return rows[0]
      })

      const insert = Effect.fn("ChatRepo.insert")(function*(userId: string, row: NewChat) {
        const rows = yield* db.insert(chats).values(row).onConflictDoUpdate(row.topic ? sameTopic(userId) : sameKey(userId)).returning(fields).pipe(Effect.orDie)
        return rows[0]!
      })

      const remove = Effect.fn("ChatRepo.remove")(function*(userId: string, id: string) {
        const rows = yield* db.delete(chats).where(and(eq(chats.userId, userId), eq(chats.id, id))).returning(fields).pipe(Effect.orDie)
        return rows[0]
      })

      const findOwner = Effect.fn("ChatRepo.findOwner")(function*(id: string) {
        const rows = yield* db.select({ userId: chats.userId }).from(chats).where(eq(chats.id, id)).limit(1).pipe(Effect.orDie)
        return rows[0]
      })

      const touch = Effect.fn("ChatRepo.touch")(function*(id: string, lastMessageAt: Date) {
        const rows = yield* db.update(chats).set({ lastMessageAt }).where(and(eq(chats.id, id), lte(chats.lastMessageAt, lastMessageAt))).returning(fields).pipe(Effect.orDie)
        return rows[0]
      })

      const setTitle = Effect.fn("ChatRepo.setTitle")(function*(id: string, title: string) {
        yield* db.update(chats).set({ title }).where(and(eq(chats.id, id), isNull(chats.title))).pipe(Effect.orDie)
      })

      const saveToken = Effect.fn("ChatRepo.saveToken")(function*(userId: string, token: string) {
        yield* db.insert(pushTokens).values({ token, userId }).onConflictDoUpdate({ target: pushTokens.token, set: { userId } }).pipe(Effect.orDie)
      })

      const tokens = Effect.fn("ChatRepo.tokens")(function*(userId: string) {
        const rows = yield* db.select({ token: pushTokens.token }).from(pushTokens).where(eq(pushTokens.userId, userId)).pipe(Effect.orDie)
        return rows.map((row) => row.token)
      })

      return ChatRepo.of({ list, findById, insert, remove, findOwner, touch, setTitle, saveToken, tokens })
    })
  )
}
