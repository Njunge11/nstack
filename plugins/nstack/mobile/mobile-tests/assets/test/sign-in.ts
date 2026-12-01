import { expo } from "@better-auth/expo"
import { betterAuth } from "better-auth"
import { testUtils } from "better-auth/plugins"
import { env } from "cloudflare:workers"
import { Effect } from "effect"
import { Hono } from "hono"
import { Pool } from "pg"
import { type AuthEnv, authOptions } from "../src/server/auth"

// The test-only auth config: the auth config of the Worker and the Test Utils plugin.
const testAuth = (pool: Pool) => betterAuth({ ...authOptions(pool), plugins: [expo(), testUtils()] })

// A new user with a session. No sign-in screen.
const makeUser = async (connectionString: string) => {
  const pool = new Pool({ connectionString, max: 1 })
  pool.on("error", () => {})
  const ctx = await testAuth(pool).$context
  const test = ctx.test
  const user = await test.saveUser(test.createUser())
  const headers = await test.getAuthHeaders({ userId: user.id })
  await pool.end()
  return { user, headers }
}

// A backend test signs in with it. `headers` has the session cookie.
export const signIn = Effect.promise(() => makeUser(env.HYPERDRIVE.connectionString))

// A flow makes its user with it: `POST /e2e/users`. Only the Worker of an end-to-end run has this route.
export const e2e = new Hono<AuthEnv>().post("/users", async (c) => {
  const { headers } = await makeUser(c.env.HYPERDRIVE.connectionString)
  return c.json({ session: headers.get("Cookie") as string }, 201)
})
