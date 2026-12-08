import { AIChatAgent, type ChatResponseResult, type OnChatMessageOptions } from "@cloudflare/ai-chat"
import { wrapAISDK } from "agents/observability/ai"
import * as ai from "ai"
import { Effect, type Layer } from "effect"
import type { Chat } from "../../db/schema"
import { chatModel } from "./chat.model"
import { type ChatNotFound, ChatService } from "./chat.service"
import { chatTools } from "./chat.tools"
import { makeRun, type Turn } from "./chat.turn"

// The trace of each turn: the model calls, the tool runs and the approvals. No hand-written span.
const tracedAI = wrapAISDK(ai)

const stepLimit = 20
// The length of the column `title`.
const titleLimit = 255
const titleTimeout = 30_000
const titleInstructions = [
  "Write the name of this chat.",
  "The name says the subject of the chat in a maximum of 6 words, in the language of the user.",
  "Give only the name: no quotation marks and no full stop."
].join(" ")
const retry = { maxAttempts: 5, baseDelayMs: 500, maxDelayMs: 10_000 }

type ChatCopy = { readonly lastMessageAt: number }
type Reminder = { readonly about: string }

const noChatAsNull = <A, R>(effect: Effect.Effect<A, ChatNotFound, R>) =>
  effect.pipe(Effect.catchTag("ChatNotFound", () => Effect.succeed(null)))

const textOf = (message: ai.UIMessage | undefined) =>
  (message?.parts ?? []).map((part) => (part.type === "text" ? part.text : "")).join("")

const line = (message: ai.UIMessage) => `${message.role}: ${textOf(message)}`

// A chat with a topic gets no title: the app makes its name from the topic.
const needsTitle = (chat: Chat | undefined) => chat?.topic === null && chat.title === null

/**
 * The general part of the chat agent. One Durable Object for each chat: its name is the id of the row in `chats`.
 * `ChatAgent` in `src/server/index.ts` extends it with the live layer, the instructions and the tools of each feature.
 */
export abstract class ChatAgentBase<R> extends AIChatAgent<Env> {
  // The stored messages have their own limit. `pruneMessages` limits what the model sees.
  maxPersistedMessages = 200

  protected abstract readonly layer: (env: Env) => Layer.Layer<R | ChatService, unknown>
  protected abstract readonly instructions: ReadonlyArray<string>
  protected abstract readonly tools: ai.ToolSet

  private run() {
    return makeRun(this.layer, this.env, this.name)
  }

  // The user of the chat comes from Postgres, never from the model and never from the client.
  private async turn(): Promise<Turn<R | ChatService> | null> {
    const run = this.run()
    const userId = await run(ChatService.use((service) => service.owner(this.name)).pipe(noChatAsNull))
    if (userId === null) {
      return null
    }
    const remind = async (at: Date, about: string) => {
      await this.schedule(at, "remind", { about } satisfies Reminder)
    }
    return { userId, run, remind }
  }

  async onChatMessage(_onFinish: unknown, options?: OnChatMessageOptions) {
    const turn = await this.turn()
    if (turn === null) {
      return new Response("This chat was deleted.", { headers: { "Content-Type": "text/plain" } })
    }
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
  }

  // After each turn: the newest time goes to Postgres, as a queued task with retries.
  protected async onChatResponse(_result: ChatResponseResult) {
    await this.queue("syncChat", { lastMessageAt: Date.now() } satisfies ChatCopy, { retry })
  }

  // Safe to repeat: the update writes a time only when no newer time is stored, and a title only when no title is stored.
  async syncChat(copy: ChatCopy) {
    const run = this.run()
    const chat = await run(ChatService.use((service) => service.touch(this.name, new Date(copy.lastMessageAt))))
    if (!needsTitle(chat)) {
      return
    }
    // The model writes the title one time, from the first message of the person and the reply to it.
    const { text } = await tracedAI.generateText({
      abortSignal: AbortSignal.timeout(titleTimeout),
      model: chatModel(this.env),
      instructions: titleInstructions,
      prompt: this.messages.slice(0, 2).map(line).join("\n\n"),
      stopWhen: ai.isStepCount(1),
      runtimeContext: { agentId: "chat-title", conversationId: this.name },
      telemetry: { functionId: "chat-title", includeRuntimeContext: { agentId: true, conversationId: true } }
    })
    const title = text.trim().slice(0, titleLimit)
    if (title === "") {
      return
    }
    await run(ChatService.use((service) => service.name(this.name, title)))
  }

  // A message that the agent starts. The reply goes to each device of the user as a push.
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
}
