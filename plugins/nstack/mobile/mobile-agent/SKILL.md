---
name: mobile-agent
description: How the chat agent of an Expo app is written with the Cloudflare Agents SDK and the AI SDK, in the same Cloudflare Worker as the Hono API. The only way. It gives how one message goes from the phone to the model and back, the agent class with one Durable Object for each chat, the session check before the agent, the model module, the instructions, the tools that call the services, the approval of a tool, the step limit, the stream and its stop, the state of a turn and of a tool in the chat, a reminder with a push notification, the list of chats in Postgres next to the messages in the Durable Object, the trace and the rate limit. Use it before code of the chat agent is written, changed or reviewed - an AI chat, an assistant, an agent, a tool that the model calls, a prompt or the instructions, the model or its settings, a tool approval, a reminder, a push notification, the chat list or the chat history, or a reply that stops. It is not for the layout of the chat screen, a service or a repository.
---

# Agent
The agent is the Cloudflare Agents SDK with the AI SDK, in the same Worker as the API. A tool calls the same service as a route. The chat screen and each card are in `mobile-ui`. The service and the repository are in `mobile-backend`.

## How one message goes
1. The phone opens a WebSocket to the Worker: `useAgent` in the chat screen. Hono checks the session (`withSession`) and the chat (`withChatAgent`), and passes the connection to the chat object.
2. The phone sends the message. The chat object stores it.
3. The chat object sends the instructions, the messages and the list of tools to the model: `streamText` in `onChatMessage`.
4. The model answers with a tool call. No code of the app selects the tool.
5. The SDK checks the input against `inputSchema` and runs `execute`.
6. The tool calls the service directly, in the same Worker: `context.run(...)`. The service calls the repository.
7. The result goes back to the model. The loop ends when the model writes only text, or at the step limit (`stopWhen`).
8. Each piece goes to the phone as it occurs: the tool call, its result, the text.
9. A card in the chat is drawn by the app from the result of its tool (`part.output`). The model does not draw it.

## The shared files
A **shared file** is a file that each project needs one time. Each shared file is a complete file in the `assets/` folder of this skill, at its path in the project. Never write a shared file by hand. Never change a shared file.
```
oxlint.agent.mjs                 the lint rules of this skill
src/chat/api/chat.agent.ts      `ChatAgentBase`: the turn, the copy for the list of chats, the reminder
src/chat/api/chat.model.ts      `chatModel`, the model module
src/chat/api/chat.turn.ts       `toolInput` and `turn`, the `inputSchema` and the `contextSchema` of each tool. The types `Turn` and `Run`
src/chat/api/chat.tools.ts      `chatTools`: the tool `remindLater`
src/chat/api/chat.gate.ts       `withAgentCookie`, `withChatAgent`
src/chat/api/chat.routes.ts     `chats`, the router of the list of chats
src/chat/api/chat.service.ts    `ChatService`
src/chat/db/chat.repo.ts        `ChatRepo`
src/server/push/ExpoPush.ts     `ExpoPush`, the module of the push service of Expo
src/chat/ui/tool-part.tsx       `ToolPart`, the state of one tool call in the chat
src/chat/ui/chat.queries.ts     `useRegisterPush`
```
This skill uses `withSession`, `withRuntime` and `Db` of `mobile-backend`.
- `src/db/schema.ts` has the tables `chats` and `pushTokens`.
- `src/chat/api/chat.prompt.ts` has the general part of the instructions: see part 1.
- The Worker entry, `src/server/index.ts`: `ChatService.layer` is in the live layer, the class `ChatAgent` is exported, `withAgentCookie` is before `withSession`, and `withChatAgent` is after `withRuntime`.
```ts
// src/db/schema.ts
export const chats = pgTable("chats", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  topic: varchar("topic", { length: 255 }),
  title: varchar("title", { length: 255 }),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull()
}, (table) => [
  unique("chats_idempotency_key_unique").on(table.userId, table.idempotencyKey),
  unique("chats_topic_unique").on(table.userId, table.topic),
  index("chats_list_index").on(table.userId, table.lastMessageAt, table.id)
])

// The Expo push tokens of the devices of a user.
export const pushTokens = pgTable("push_tokens", {
  token: varchar("token", { length: 255 }).primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" })
}, (table) => [index("push_tokens_user_index").on(table.userId)])
export type Chat = Pick<typeof chats.$inferSelect, "id" | "topic" | "title" | "lastMessageAt">
export type NewChat = typeof chats.$inferInsert
```
```ts
// src/server/index.ts
import * as CloudflareTracer from "@effect/platform-cloudflare/CloudflareTracer"
import { Layer } from "effect"
import { Hono } from "hono"
import { ChatAgentBase } from "../chat/api/chat.agent"
import { withAgentCookie, withChatAgent } from "../chat/api/chat.gate"
import { chatPrompt } from "../chat/api/chat.prompt"
import { chats } from "../chat/api/chat.routes"
import { ChatService } from "../chat/api/chat.service"
import { todosPrompt } from "../features/todos/api/todos.prompt"
import { todos } from "../features/todos/api/todos.routes"
import { TodoService } from "../features/todos/api/todos.service"
import { todoTools } from "../features/todos/api/todos.tools"
import { withAuth, withSession } from "./auth"
import { Db } from "./Db"
import { type AppEnv, withRuntime } from "./runtime"

// The official tracer sends each Effect span to the trace store of Cloudflare.
const liveLayer = (env: Env) =>
  Layer.mergeAll(TodoService.layer, ChatService.layer).pipe(
    Layer.provide(Db.layer(env.HYPERDRIVE.connectionString)),
    Layer.provideMerge(CloudflareTracer.layer)
  )

// The Durable Object of one chat. A new feature adds its prompt and its tools here.
export class ChatAgent extends ChatAgentBase<TodoService> {
  protected readonly layer = liveLayer
  protected readonly instructions = [chatPrompt, todosPrompt]
  protected readonly tools = { ...todoTools }
}

const app = new Hono<AppEnv<TodoService | ChatService>>()
  .use(withAuth)
  .all("/api/auth/*", (c) => c.var.auth.handler(c.req.raw))
  .use("/agents/*", withAgentCookie)
  .use(withSession)
  .use(withRuntime(liveLayer))
  .use(withChatAgent)
  .route("/todos", todos)
  .route("/chats", chats)

export type AppType = typeof app
export default app
```

## Words
- **Agent**: the class `ChatAgent` in `src/server/index.ts`. It extends `ChatAgentBase`, and `ChatAgentBase` extends `AIChatAgent`.
- **Chat object**: the Durable Object of one chat. It is one instance of the agent. Its name is the id of the row of the chat in the table `chats`.
- **Person**: the human who uses the app. **User**: the row of the person in the database. Its id is `userId`.
- **Turn**: one message of the person and the full reply to it, with each tool call.
- **Step**: one call of the model in a turn.
- **Tool**: a function that the model can call. It is one `tool({ ... })` in a tools file.
- **Tools file**: `<feature>.tools.ts`. **Prompt file**: `<feature>.prompt.ts`.
- **Instructions**: the system text that the model gets in each turn.
- **Turn context**: the `context` of a tool. It has `userId`, `run` and `remind`. The agent makes it. The model never sees it.
- **Model module**: `src/chat/api/chat.model.ts`.
- **Copy**: the fields `title` and `lastMessageAt` of the table `chats`. Their source is the messages.
- **Topic**: a thing that has one chat for each user, for example one day or one order. The app gives it as a text: `2030-01-31`.
- **The check**: the two commands `bunx tsc --noEmit` and `bun run lint`.

## The check
The work is done only when each of the two commands exits with 0. Run the check before you say that the work is done. `bun run lint` refuses each fault of this skill that `oxlint.agent.mjs` has a message for, and its message says what to write.
- Fix each finding in the code. Never turn off a rule. Never add a disable comment.
- Code that was in the project before the task and that fails the check is corrected in the same change. Never ask if you must correct it. Never end the work with a failed check.

## The files
```
src/chat/api/chat.prompt.ts                       the general part of the instructions
src/features/<feature>/api/<feature>.prompt.ts    the prompt file of a feature
src/features/<feature>/api/<feature>.tools.ts     the tools file of a feature
src/features/<feature>/ui/cards/<card>.tsx        the card of a tool
src/chat/ui/chat-screen.tsx                       the chat screen
src/server/index.ts                               the agent, and the Worker entry
```
- The chat is a surface, not a feature. `src/chat/api/` and `src/chat/db/` have the general parts, and they never import a feature. Each feature keeps its tools file and its prompt file.
- `src/server/index.ts` is the one file that names each feature. A new feature adds two things to the agent: its prompt to `instructions`, and its tools to `tools`.
- UI code imports a file of `src/chat/api/` only with `import type`.

## 1. The agent
- The agent class is `AIChatAgent`. It stores the messages in the SQLite of the chat object: `wrangler.jsonc` has the binding `ChatAgent` and `new_sqlite_classes`.
- One chat object for each chat.
```ts
// src/chat/api/chat.agent.ts
export abstract class ChatAgentBase<R> extends AIChatAgent<Env> {
```
- The agent is connected to the Hono app with `agentsMiddleware()`, in `withChatAgent`.
- The Worker checks the session before a request reaches the agent: `withSession` is before `withChatAgent`, so a request with no session gets a 401. A WebSocket of a phone cannot set a header: the chat screen gives the session cookie to `query` of `useAgent`, and `withAgentCookie` gives it to `withSession`.
- The server chooses the chat object from the user id. `check` reads the row of the chat with the user id of the session and the name of the path. With no such row the answer is a 403, and no chat object starts. The client never makes a name: a name is the id of a row that `POST /chats` made.
```ts
// src/chat/api/chat.gate.ts
export const withChatAgent = createMiddleware<AppEnv<ChatService>>((c, next) => {
  const check = async (_request: Request, route: { name: string }) => {
    const chat = await c.var.run(ChatService.use((service) => service.get(c.var.user.id, route.name)).pipe(noChatAsNull))
    if (chat === null) {
      return new Response("Forbidden", { status: 403 })
    }
  }
  return agentsMiddleware<AppEnv<ChatService>>({ options: { onBeforeConnect: check, onBeforeRequest: check } })(c, next)
})
```
```tsx
// src/chat/ui/chat-screen.tsx
  const agent = useAgent({
    agent: "ChatAgent",
    name: chatId,
    host: process.env.EXPO_PUBLIC_API_HOST,
    query: async () => ({ cookie: await authClient.getCookie() })
  })
```
- The model comes through `createAI` and AI Gateway. `id` is the gateway, and `CHAT_MODEL` is a model of its catalog: the app has no key of a model vendor.
- The model module reads `CHAT_MODEL` and `CHAT_MODEL_EFFORT` and makes the model. No other code names a model: no other file imports a model package, has a model id or reads the two settings. A change of the model is a change of `vars` in `wrangler.jsonc`.
```ts
// src/chat/api/chat.model.ts
export const chatModel = (env: Env) =>
  createAI({ binding: env.AI, id: env.AI_GATEWAY_ID })(env.CHAT_MODEL, { reasoningEffort: env.CHAT_MODEL_EFFORT })
// ❌ in a tools file: a second place that names a model
const model = createAI({ binding: env.AI })("anthropic/claude-opus-5.5")
```
- The instructions are the minimal text that gives the full behavior of the agent.
- The instructions have sections with Markdown headers. The general part is `chatPrompt` in `src/chat/api/chat.prompt.ts`. Each feature adds one section in its prompt file.
```ts
// src/chat/api/chat.prompt.ts
export const chatPrompt = `You are the assistant of a todo app. You talk with one person in a chat on a phone.

## Answers
- Answer in one or two short sentences. The app shows the result of a tool as a card, so do not repeat it in the text.
- Ask one question when the request is not clear. Do not guess.

## Tools
- Read data with a tool before you answer a question about it. Never answer from memory.
- When a tool fails, read its message, change the input and call it again one time. Then tell the person what did not work.`
// src/features/todos/api/todos.prompt.ts
export const todosPrompt = `## Todos
- A todo has a title, a priority (low, normal, high) and a state (open, done).
- Call listTodos before you answer a question about the todos, and before you delete a todo: it gives the ids.
- Call deleteTodo only when the person asks to delete a todo. The app asks the person to approve it.`
```

## 2. The tools
- A tool is a `description`, an `inputSchema`, the `contextSchema` and one call of a service: one `context.run(...)` in `execute`. It has no business rule and no query. A tools file imports only `ai`, `effect`, `toolInput`, `turn` and the service of its feature.
- `inputSchema` is an Effect Schema in `toolInput(...)`. The model gets its JSON Schema, and the SDK checks each input with it before `execute`.
- The name, the inputs and the answer of a tool are written for the model:
  - The name is a verb and its thing: `createTodo`, `listTodos`.
  - The `description` says what the tool does and when the model calls it.
  - Each input has `.annotate({ description })` with an example. An input that the model can leave out is `Schema.optionalKey(...)`: with `Schema.optional(...)`, the JSON Schema lets the model send `null`, and the check refuses `null`. An input that is an id has the name of its thing: `todoId`, never `id`.
  - The answer has only the fields that the model or the card needs.
- A tool gets the user from the server: `context.userId`. Never write the user in `inputSchema`: the model can name a different user.
- A write of a tool makes no second row. The key of the write is `toolCallId`: the service gets it in the place of the `Idempotency-Key` of a route.
```ts
// src/features/todos/api/todos.tools.ts
export const createTodo = tool({
  description: "Create one todo for the person. Use it when the person asks to add, note or remember a task.",
  inputSchema: toolInput(Schema.Struct({
    title: Schema.NonEmptyString.check(Schema.isMaxLength(255)).annotate({ description: "The task in a few words, for example \"Buy milk\"" }),
    priority: Schema.optionalKey(Schema.Literals(["low", "normal", "high"]).annotate({ description: "Leave it out when the person gives no priority" }))
  })),
  contextSchema: turn<TodoService>(),
  execute: async (input, { context, toolCallId }) =>
    context.run(TodoService.use((service) => service.create(context.userId, toolCallId, input)))
})
// ❌ the user from the model, a query and a business rule in the tool, and no key
export const createTodo = tool({
  inputSchema: toolInput(Schema.Struct({ userId: Schema.String, title: Schema.String })),
  execute: async ({ userId, title }) => {
    if (title.length > 255) return { error: "too long" }
    return db.insert(todos).values({ userId, title })
  }
})
```
- An error of a tool is an answer that tells the model what to change. Turn each expected error of the service into a value with `Effect.catchTag`, then `throw new Error(...)` with a text that says what was wrong and which call corrects it. The model gets the text, and the chat screen gets the state `output-error`.
- A write with a high impact asks the person first: `needsApproval` on the tool. A high impact is a payment, a delete, or an action outside the app. The tool does not run before the person approves it in the chat screen.
```ts
// src/features/todos/api/todos.tools.ts
const notFoundAsNull = <A, R>(effect: Effect.Effect<A, TodoNotFound, R>) =>
  effect.pipe(Effect.catchTag("TodoNotFound", () => Effect.succeed(null)))
export const deleteTodo = tool({
  description: "Delete one todo of the person. The person cannot undo it. Call listTodos first to get the id.",
  inputSchema: toolInput(Schema.Struct({
    todoId: Schema.Int.annotate({ description: "The id of the todo, from listTodos" })
  })),
  contextSchema: turn<TodoService>(),
  needsApproval: async () => true,
  execute: async ({ todoId }, { context }) => {
    const todo = await context.run(TodoService.use((service) => service.remove(context.userId, todoId)).pipe(notFoundAsNull))
    if (todo === null) {
      throw new Error(`No todo has the id ${todoId}. Call listTodos to get the ids, then call deleteTodo with one of them.`)
    }
    return { deleted: todo.title }
  }
})
```
```tsx
// src/chat/ui/chat-screen.tsx: `onApproval` is `addToolApprovalResponse` of `useAgentChat`
        case "tool-deleteTodo":
          return (
            <ToolPart part={part} running="Deleting the todo" question="Delete this todo? You cannot undo this." onApproval={onApproval}>
              <Text style={styles.text}>The todo is deleted.</Text>
            </ToolPart>
          )
// src/chat/ui/tool-part.tsx
    case "approval-requested":
      return approval ? (
        <>
          <Text>{question}</Text>
          <Button title="Approve" onPress={() => onApproval({ id: approval.id, approved: true })} />
          <Button title="Reject" onPress={() => onApproval({ id: approval.id, approved: false })} />
        </>
      ) : null
```
- One turn has a limit on its steps: `stopWhen: isStepCount(stepLimit)`, and `stepLimit` is 20. Each model call has `stopWhen` and `abortSignal`.
```ts
// src/chat/api/chat.agent.ts, in `onChatMessage`
    const tools = { ...chatTools, ...this.tools }
    const result = tracedAI.streamText({
      abortSignal: options?.abortSignal,
      model: chatModel(this.env),
      instructions: this.instructions.join("\n\n"),
      messages: ai.pruneMessages({
        messages: await ai.convertToModelMessages(this.messages, { tools }),
        toolCalls: "before-last-2-messages",
        reasoning: "before-last-message"
      }),
      tools,
      toolsContext: { remindLater: turn, ...Object.fromEntries(Object.keys(this.tools).map((name) => [name, turn])) },
      stopWhen: ai.isStepCount(stepLimit),
      runtimeContext: { agentId: "chat-agent", conversationId: this.name },
      telemetry: { functionId: "chat-agent", includeRuntimeContext: { agentId: true, conversationId: true } }
    })
    return result.toUIMessageStreamResponse()
```

## 3. The chat turn
- The reply is a stream: `onChatMessage` returns `result.toUIMessageStreamResponse()`. The person can stop it: the chat screen calls `stop` of `useAgentChat`, and `abortSignal: options?.abortSignal` stops the model call.
- While a turn runs, the app shows it: `isStreaming` of `useAgentChat`.
```tsx
// src/chat/ui/chat-screen.tsx
  const { messages, error, sendMessage, regenerate, stop, isStreaming, addToolApprovalResponse } = useAgentChat({ agent })
// ...
        {isStreaming && <Text style={styles.state}>The assistant writes...</Text>}
// ...
        <TextInput style={styles.input} placeholder="Ask about the todos..." value={input} onChangeText={setInput} onSubmitEditing={submit} editable={!isStreaming} />
        {isStreaming && <Button title="Stop" onPress={() => stop()} />}
```
- While a tool runs, the app shows the state of the tool in the words of the person. `ToolPart` shows `running` until the output is there, then the card.
```tsx
// src/chat/ui/chat-screen.tsx, in `Message`
        case "tool-createTodo":
          return (
            <ToolPart part={part} running="Creating the todo" onApproval={onApproval}>
              <TodoCard {...(part.output as Todo)} />
            </ToolPart>
          )
// src/chat/ui/tool-part.tsx
  switch (part.state) {
    case "input-streaming":
    case "input-available":
    case "approval-responded":
      return <Text>{`${running}...`}</Text>
```
- A turn that stops before its end continues by itself. `AIChatAgent` stores each piece of the reply, continues the turn when the connection is lost, and sends the stored pieces when the app connects again. Write no code for it.
```ts
// src/chat/api/chat.agent.ts: `onChatMessage` and nothing else. No code stores a piece or sends it again.
  async onChatMessage(_onFinish: unknown, options?: OnChatMessageOptions) {
// ❌ in the chat screen: the reply is lost when the app connects again
useAgentChat({ agent, resume: false })
```
- A long chat has two separate limits. `maxPersistedMessages` is the limit of the stored messages. `pruneMessages()` is the limit of what the model sees: it removes the old tool calls and the old reasoning. See the `streamText` call in part 2.
```ts
// src/chat/api/chat.agent.ts
  maxPersistedMessages = 200
```
- A message that the agent starts (a reminder) is a scheduled task: `this.schedule(at, "remind", ...)`. The task is stored in the chat object. Its method waits until the chat is stable (`waitUntilStable`), then starts the turn with `saveMessages`.
- A reminder reaches a closed app as a push through Expo. After the turn, `remind` gives the text of the reply to `ChatService.push`, and `ExpoPush` sends it to each push token of the user. The chat screen sends the push token of the device with `useRegisterPush`, one time, when it opens.
```ts
// src/chat/api/chat.agent.ts
    const remind = async (at: Date, about: string) => {
      await this.schedule(at, "remind", { about } satisfies Reminder)
    }
// ...
  async remind(reminder: Reminder) {
    const stable = await this.waitUntilStable({ timeout: 30_000 })
    const turn = await this.turn()
    if (!stable || turn === null) {
      return
    }
    await this.saveMessages((messages) => [
      ...messages,
      { id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text: `Remind me now: ${reminder.about}` }] }
    ])
    const body = textOf(this.messages.at(-1))
    await turn.run(ChatService.use((service) => service.push(turn.userId, { title: "Reminder", body, data: { chatId: this.name } })))
  }
```
```tsx
// src/chat/ui/chat.queries.ts
  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data
// ...
      const token = await registerForPushNotificationsAsync()
      return token === undefined ? null : parseResponse(api.chats["push-token"].$post({ json: { token } }))
```

## 4. The list of chats and the messages: two stores
The list of chats is in Postgres. The messages are in the chat object.
- Each fact has one owner. No code writes one fact to the two stores in one step: when the second write fails, the two stores differ, and nothing corrects them.
- Postgres owns the fact that a chat exists, and its user. `POST /chats` makes the row first. The name of the chat object is the id of the row. The agent reads the user of its chat from Postgres at the start of each turn (`service.owner(this.name)`): with no row there is no turn.
```ts
// src/chat/api/chat.routes.ts
  .post("/", sValidator("header", WriteHeader), sValidator("json", NewChat), async (c) => {
    const key = c.req.valid("header")["idempotency-key"]
    const { topic } = c.req.valid("json")
    const chat = await c.var.run(ChatService.use((service) => service.create(c.var.user.id, key, topic)))
    return c.json(chat, 201)
  })
// src/chat/api/chat.agent.ts, in `turn`
    const userId = await run(ChatService.use((service) => service.owner(this.name)).pipe(noChatAsNull))
    if (userId === null) {
      return null
    }
```
- A chat can have a topic. `POST /chats` with `{ topic }` gives the chat of that topic: the first request makes the row, and each later request gives the same row. The table has a `unique` constraint on the owner and the topic. A chat with no topic has no such limit: each `POST /chats` with `{}` makes a new chat.
- A screen that shows the chat of a topic (the chat of today) sends that request when it opens, then connects with the id of the row. Never search the list for the chat of a topic, and never make the name of a chat object in the app.
- The app makes the name of a chat with a topic from the topic: `Mon 31 Jan` from `2030-01-31`. The list shows `title` only for a chat with no topic. A chat with no topic and no title yet shows the text `New chat`.
```ts
// src/chat/db/chat.repo.ts
const sameTopic = (userId: string) => ({ target: [chats.userId, chats.topic], set: { userId } })
// ... in `insert`
        const rows = yield* db.insert(chats).values(row).onConflictDoUpdate(row.topic ? sameTopic(userId) : sameKey(userId)).returning(fields).pipe(Effect.orDie)
// src/chat/ui/chats.queries.ts: the chat of one day
    mutationFn: ({ key, topic }: { key: string; topic: string }) => parseResponse(api.chats.$post({ header: { "idempotency-key": key }, json: { topic } })),
// ❌ the app looks for the chat of today in the list: two phones make two chats of one day
const today = page.items.find((chat) => chat.title === name) ?? (await createChat())
```
- The chat object owns the messages. Postgres has no copy of a message.
- The copy comes from the messages. After each turn, `onChatResponse` sends the time of the newest message to Postgres.
- The send is a queued task of the agent, with retries: `this.queue("syncChat", ..., { retry })`. The task is stored in the chat object and survives a restart.
- The model writes the title of a chat with no topic, one time: after the first turn, from the first message of the person and the reply to it. It is one `generateText` call in the queued task, with the model of the model module, one step and a time limit. Never cut the title from a message. A chat with a topic gets no title.
- The updates in Postgres are safe to repeat. The time is written only when no newer time is stored: the `where` has `lte(chats.lastMessageAt, lastMessageAt)`. The title is written only when the chat has no title: `isNull(chats.title)`. A task that runs two times, or after a newer task, changes nothing.
```ts
// src/chat/api/chat.agent.ts
const retry = { maxAttempts: 5, baseDelayMs: 500, maxDelayMs: 10_000 }
// ...
const needsTitle = (chat: Chat | undefined) => chat?.topic === null && chat.title === null
// ...
  protected async onChatResponse(_result: ChatResponseResult) {
    await this.queue("syncChat", { lastMessageAt: Date.now() } satisfies ChatCopy, { retry })
  }
// ...
  async syncChat(copy: ChatCopy) {
    const run = this.run()
    const chat = await run(ChatService.use((service) => service.touch(this.name, new Date(copy.lastMessageAt))))
    if (!needsTitle(chat)) {
      return
    }
    const { text } = await tracedAI.generateText({
      abortSignal: AbortSignal.timeout(titleTimeout),
      model: chatModel(this.env),
      instructions: titleInstructions,
      prompt: this.messages.slice(0, 2).map(line).join("\n\n"),
      stopWhen: ai.isStepCount(1),
// ...
    await run(ChatService.use((service) => service.name(this.name, title)))
  }
// src/chat/db/chat.repo.ts
        const rows = yield* db.update(chats).set({ lastMessageAt }).where(and(eq(chats.id, id), lte(chats.lastMessageAt, lastMessageAt))).returning(fields).pipe(Effect.orDie)
// ...
        yield* db.update(chats).set({ title }).where(and(eq(chats.id, id), isNull(chats.title))).pipe(Effect.orDie)
// ❌ the title is a piece of the first message
const title = textOf(this.messages.find(isUser)).slice(0, 60)
// ❌ the time in the two stores in one step: a fault after the first write leaves an old time in the list
await this.persistMessages(messages)
await run(ChatService.use((service) => service.touch(this.name, new Date())))
```
- A delete of a chat removes the row in Postgres first. Then the messages are removed: `destroy()` of the chat object. After the first step no request reaches the chat object, because `check` finds no row.
```ts
// src/chat/api/chat.routes.ts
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
```

## 5. The run
- Each turn has a trace with its request and its response: the model calls, the tool runs and the approvals. It is configuration only: `observability` in `wrangler.jsonc`, `wrapAISDK(ai)` one time, and `telemetry` with `runtimeContext` on the `streamText` call (part 2). `functionId` is the fixed name of the agent, never the id of a chat or of a user. Never write a span by hand: no `startSpan` and no `withSpan` in agent code.
```ts
// src/chat/api/chat.agent.ts
const tracedAI = wrapAISDK(ai)
```
- The model calls have a rate limit. It is a setting of the gateway of `AI_GATEWAY_ID`, not code. Make the gateway with the create request of the AI Gateway API: the body is `ai-gateway.json`. A call above the limit gets a 429, and the turn ends with an error at the message.
```jsonc
// ai-gateway.json
{
  "id": "chat",
  "rate_limiting_interval": 60,
  "rate_limiting_limit": 100,
  "rate_limiting_technique": "sliding"
}
```
- Nothing of the agent has an automatic test or an eval. The developer tests the agent by hand with the trace. Never write a test file for `src/chat/`, for a tools file or for a prompt file, never write an eval, and never import a mock model (`ai/test`).

## Review checklist
The check holds each other rule of this skill. It cannot check these items. Check them by hand. Reject the change if an item is true.
1. A tool has a business rule: a condition on data that is not the conversion of an expected error to an answer for the model.
2. The name of a tool is not a verb and its thing, or its `description` does not say what the tool does and when the model calls it.
3. An input of a tool has no `.annotate({ description })`, or an input that is an id has the name `id`.
4. An input that the model can leave out is `Schema.optional(...)`.
5. The answer of a tool has a field that the model and the card do not need.
6. A write of a tool does not give `toolCallId` to the service as its key.
7. A write with a high impact (a payment, a delete, an action outside the app) has no `needsApproval`.
8. An expected error of the service does not become an `Error` with a text that says what was wrong and which call corrects it.
9. The prompt of a feature is not in `instructions` of `ChatAgent`, or its tools are not in `tools`.
10. A section of the instructions has no Markdown header, or the section of a feature is not in its prompt file.
11. The client makes the name of a chat object, or `withSession` is not before `withChatAgent`.
12. A tool call in the chat screen has no `ToolPart` with `running` in the words of the person.
13. `useAgentChat` has `resume: false`, or code stores a piece of the reply or sends it again.
14. Code writes one fact to the two stores in one step.
15. A delete of a chat calls `destroy()` before it removes the row in Postgres.
16. `functionId` is the id of a chat or of a user.
17. A shared file is not the same as its file in `assets/`.
18. The app finds the chat of a topic in a way that is not `POST /chats` with `{ topic }`, or the list shows `title` for a chat with a topic, or no text for a chat with no title.
