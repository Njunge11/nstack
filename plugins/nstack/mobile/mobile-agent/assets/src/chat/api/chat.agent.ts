// `./chat.turn` is the first import: it starts zod before the `ai` package uses it.
import { makeRun, type Turn } from "./chat.turn"
import { AIChatAgent, type ChatResponseResult, type OnChatMessageOptions } from "@cloudflare/ai-chat"
import { wrapAISDK } from "agents/observability/ai"
import * as ai from "ai"
import { Effect, type Layer } from "effect"
import { chatModel } from "./chat.model"
import { type ChatNotFound, ChatService } from "./chat.service"
import { chatTools } from "./chat.tools"

// The trace of each turn: the model calls, the tool runs and the approvals. No hand-written span.
const tracedAI = wrapAISDK(ai)

const stepLimit = 20
const titleLength = 60
const retry = { maxAttempts: 5, baseDelayMs: 500, maxDelayMs: 10_000 }

type ChatCopy = { readonly title: string; readonly lastMessageAt: number }
type Reminder = { readonly about: string }

const noChatAsNull = <A, R>(effect: Effect.Effect<A, ChatNotFound, R>) =>
  effect.pipe(Effect.catchTag("ChatNotFound", () => Effect.succeed(null)))

const textOf = (message: ai.UIMessage | undefined) =>
  (message?.parts ?? []).map((part) => (part.type === "text" ? part.text : "")).join("")

const isUser = (message: ai.UIMessage) => message.role === "user"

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

  // After each turn: the newest title and time go to Postgres, as a queued task with retries.
  protected async onChatResponse(_result: ChatResponseResult) {
    const title = textOf(this.messages.find(isUser)).slice(0, titleLength) || "New chat"
    await this.queue("syncChat", { title, lastMessageAt: Date.now() } satisfies ChatCopy, { retry })
  }

  // Safe to repeat: the update writes a state only when the state is newer than the stored one.
  async syncChat(copy: ChatCopy) {
    await this.run()(ChatService.use((service) => service.touch(this.name, { title: copy.title, lastMessageAt: new Date(copy.lastMessageAt) })))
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
