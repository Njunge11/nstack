import { Effect } from "effect"
import { createMiddleware } from "hono/factory"
import { agentsMiddleware } from "hono-agents"
import type { AppEnv } from "../../server/runtime"
import { type ChatNotFound, ChatService } from "./chat.service"

const noChatAsNull = <A, R>(effect: Effect.Effect<A, ChatNotFound, R>) =>
  effect.pipe(Effect.catchTag("ChatNotFound", () => Effect.succeed(null)))

// The WebSocket of a phone cannot set a header. The app sends the session cookie in the query of each
// request to the agent, and this middleware gives it to `withSession` as the `cookie` header.
export const withAgentCookie = createMiddleware(async (c, next) => {
  const cookie = c.req.query("cookie")
  if (cookie !== undefined) {
    const request = new Request(c.req.raw)
    request.headers.set("cookie", cookie)
    c.req.raw = request
  }
  await next()
})

// The agent is connected to the Hono app here. `withSession` is before this middleware.
// The name in the path is the id of a chat. Only a chat of the user of the session reaches its Durable Object.
export const withChatAgent = createMiddleware<AppEnv<ChatService>>((c, next) => {
  const check = async (_request: Request, route: { name: string }) => {
    const chat = await c.var.run(ChatService.use((service) => service.get(c.var.user.id, route.name)).pipe(noChatAsNull))
    if (chat === null) {
      return new Response("Forbidden", { status: 403 })
    }
  }
  return agentsMiddleware<AppEnv<ChatService>>({ options: { onBeforeConnect: check, onBeforeRequest: check } })(c, next)
})
