import { drizzleAdapter } from "@better-auth/drizzle-adapter"
import { expo } from "@better-auth/expo"
import { type BetterAuthOptions, betterAuth } from "better-auth"
import { waitUntil } from "cloudflare:workers"
import { drizzle } from "drizzle-orm/node-postgres"
import { createMiddleware } from "hono/factory"
import { Pool } from "pg"
import * as schema from "../db/schema"

// Better Auth reads `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` from `process.env`.
export const authOptions = (pool: Pool) =>
  ({
    database: drizzleAdapter(drizzle({ client: pool }), { provider: "pg", schema }),
    socialProviders: {
      google: {
        clientId: [process.env.GOOGLE_WEB_CLIENT_ID as string, process.env.GOOGLE_IOS_CLIENT_ID as string, process.env.GOOGLE_ANDROID_CLIENT_ID as string],
        clientSecret: process.env.GOOGLE_CLIENT_SECRET as string
      }
    },
    plugins: [expo()],
    trustedOrigins: [process.env.APP_SCHEME as string],
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      backgroundTasks: { handler: waitUntil }
    }
  }) satisfies BetterAuthOptions

const makeAuth = (pool: Pool) => betterAuth(authOptions(pool))
type Auth = ReturnType<typeof makeAuth>

export type AuthEnv = {
  Bindings: Env
  Variables: { auth: Auth; user: Auth["$Infer"]["Session"]["user"]; session: Auth["$Infer"]["Session"]["session"] }
}

// One auth instance for one request, because the database client is for one request.
export const withAuth = createMiddleware<AuthEnv>(async (c, next) => {
  const pool = new Pool({ connectionString: c.env.HYPERDRIVE.connectionString, max: 1 })
  // The pool raises `error` when its idle client closes. With no listener, that is an unhandled error.
  pool.on("error", () => {})
  c.set("auth", makeAuth(pool))
  try {
    await next()
  } finally {
    waitUntil(pool.end())
  }
})

// The one middleware that puts the session in the context. No session: a 401.
export const withSession = createMiddleware<AuthEnv>(async (c, next) => {
  const session = await c.var.auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) {
    return c.json({ message: "Sign in first." }, 401)
  }
  c.set("user", session.user)
  c.set("session", session.session)
  await next()
})
