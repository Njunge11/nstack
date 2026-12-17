# AI chat

Each chat is one Durable Object: an `AIChatAgent` of the Cloudflare Agents SDK. It keeps the chat's messages in its own SQLite, streams the reply, and resumes the stream after a reconnect. Postgres keeps the list of each user's chats: a `chats` table in the `chat` feature.

```
bun add agents @cloudflare/ai-chat ai hono-agents
bunx expo install react-native-keyboard-controller
```

Old names that now fail or are deprecated: `agents/ai-react`, `agents/ai-chat-agent`, `result.toUIMessageStreamResponse()`, `stepCountIs`.

## Server

```ts
// src/features/chat/agent.ts
import { AIChatAgent } from "@cloudflare/ai-chat"
import { convertToModelMessages, createUIMessageStreamResponse, isStepCount, pruneMessages, streamText, toUIMessageStream } from "ai"

export class ChatAgent extends AIChatAgent<Env["Bindings"]> {
  async onChatMessage() {
    const result = streamText({
      model,
      system,
      messages: pruneMessages({
        messages: await convertToModelMessages(this.messages),
        toolCalls: "before-last-2-messages",
      }),
      tools,
      stopWhen: isStepCount(5),
    })
    return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream, tools }) })
  }
}
```

- **What reaches the model:** `pruneMessages` only. Never `messages.slice(-n)`: it can cut a tool call from its result.
- **Tools:** `tool({ description, inputSchema, execute })` in `src/features/chat/tools.ts`. Each `execute` calls one service function of the feature it acts on, and `inputSchema` is that feature's schema from `input.ts`. A tool opens its database client as `src/server/db.ts` does, and closes it after.
- **A tool that changes data:** the user approves it first. Set `needsApproval` on the tool (`@cloudflare/ai-chat` README). The app shows its `approval-requested` part with Approve and Deny, which call `chat.addToolApprovalResponse({ id, approved })`.

`src/server/index.ts`:
- `export { ChatAgent } from "@/features/chat/agent"`.
- `.use("/agents/*", agentsMiddleware({ options: { onBeforeConnect, onBeforeRequest } }))` in the chain.
- Set both hooks; with one, the other kind of request goes unchecked. Each hook gets the user from the session, checks the route's class name and chat name, and returns a `Response` to refuse unless `chats` has that chat for that user. Never take the user from the message body.

`wrangler.jsonc`:

```jsonc
"durable_objects": { "bindings": [{ "name": "ChatAgent", "class_name": "ChatAgent" }] },
"migrations": [{ "tag": "v1", "new_sqlite_classes": ["ChatAgent"] }]
```

A new chat: the service inserts the `chats` row with `crypto.randomUUID()` as its id. The id names the Durable Object, so no one can guess it.

## Client

```tsx
import { useAgentChat } from "@cloudflare/ai-chat/react"
import { useAgent } from "agents/react"

const agent = useAgent({ agent: "chat-agent", name: chatId, host, query: { token } })
const chat = useAgentChat({ agent })
```

- `host` is the Worker's host: the default, `window.location.host`, does not exist in the app.
- Send with `chat.sendMessage({ text })`. While `chat.status` is `"submitted"` or `"streaming"`, the send button becomes a stop button that calls `chat.stop()`.
- Render each `message.parts`: a `text` part as text; a `tool-<name>` part by its `state` (`input-streaming`, `input-available`, `approval-requested`, `output-available`, `output-error`, `output-denied`) in a `switch` with a branch for each.
- The message list is a `FlashList` with `KeyboardChatScrollView` as its scroll component, and the composer is in a `KeyboardStickyView` (react-native-keyboard-controller, "Building a chat app").
