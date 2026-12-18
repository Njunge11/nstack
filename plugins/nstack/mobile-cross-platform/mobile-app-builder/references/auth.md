# Sign-in

Better Auth on the Worker, with Google sign-in. The app gets a Google ID token with the native Google SDK, and Better Auth checks it. The phone keeps the session cookie in SecureStore.

```
bun add better-auth @better-auth/expo @better-auth/drizzle-adapter react-native-nitro-google-signin react-native-nitro-modules
bunx expo install expo-secure-store expo-network expo-linking expo-web-browser
```

- `app.json` `plugins`: `["react-native-nitro-google-signin", { "iosUrlScheme": "com.googleusercontent.apps.<iOS client ID>" }]`.
- Not the browser sign-in of `signIn.social` with a `callbackURL`: Google refuses a redirect to a raw IP address, so it fails against the Worker of `bun run dev` on a phone.
- `react-native-nitro-google-signin`, not `@react-native-google-signin/google-signin`: on Android it uses Credential Manager, and the old Google Sign-In SDK is deprecated (Expo, "Using Google authentication").

## Tables

The tables come from the Better Auth CLI, once, into `src/features/auth/schema.ts`:

```bash
cat > auth.gen.ts <<'EOF'
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2"
import { expo } from "@better-auth/expo"
import { betterAuth } from "better-auth"
export const auth = betterAuth({ database: drizzleAdapter({}, { provider: "pg" }), plugins: [expo()] })
EOF
bun x auth@latest generate --config auth.gen.ts --output src/features/auth/schema.ts -y && rm auth.gen.ts
bun run db:generate --name=auth
```

The `relations-v2` adapter writes the relations as `authRelations`, a part that goes after the full relations:

```ts
// src/server/relations.ts
const { authRelations, ...auth } = authSchema

export const relations = { ...defineRelations({ ...hello, ...auth }), ...authRelations }
```

Each table of the app that holds a user's rows: `userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" })`. Then a deleted account takes its rows with it.

## Server

```ts
// src/server/auth.ts
// One instance per request: a Worker cannot keep the database client between requests.
export function auth(db: Db, env: Env["Bindings"]) {
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    socialProviders: {
      google: { clientId: env.GOOGLE_WEB_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
    },
    trustedOrigins: ["<scheme>://"],
    plugins: [expo()],
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    user: { deleteUser: { enabled: true } },
  })
}

export type UserEnv = Env & { Variables: { userId: string } }

// Each route after this middleware has the signed-in user. No session: a 401 problem.
export const withUser = createMiddleware<UserEnv>(async (c, next) => {
  const session = await auth(c.var.db, c.env).api.getSession({ headers: c.req.raw.headers })
  if (!session) throw new AppError(401, "signed-out", "Sign in to continue")
  c.set("userId", session.user.id)
  await next()
})
```

- `<scheme>` is `scheme` of `app.json`.
- `clientId` is the Web client ID: the ID token's audience is the Web client.
- `cf-connecting-ip`: a Worker's request has no `X-Forwarded-For`, so without it the rate limit puts all users in one bucket (Better Auth, "Cloudflare Guide").
- Add the four values to `Env["Bindings"]` in `src/server/db.ts`, to `.env.local`, and to the Worker with `bunx wrangler secret put <NAME>`.

`src/server/index.ts`: the auth route before `withUser`, each signed-in route after it.

```ts
const app = new Hono<Env>()
  .use(requestId())
  .use(withDb)
  .all("/api/auth/*", (c) => auth(c.var.db, c.env).handler(c.req.raw))
  .use(withUser)
  .route("/budgets", budgets)
```

- A feature's routes are `new Hono<UserEnv>()`, and pass `c.var.userId` to the service. Never take the user from the body, the query or a param.
- `onError` and `problem` in `src/server/errors.ts` take `<E extends Env>(err: Error, c: Context<E>)`, so the app of the tests can be a `Hono<UserEnv>`.
- `testApp(userId = "user-1")` in `src/server/test-db.ts` is a `Hono<UserEnv>` that sets `userId`. A route test of another user's row calls `testApp("user-2")`.

## Client

In `src/lib/api.ts`, next to `api`: one file, so the two do not import each other.

```ts
GoogleOneTapSignIn.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID!, iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID })

export const authClient = createAuthClient({
  baseURL: apiUrl,
  plugins: [expoClient({ scheme: "<scheme>", storagePrefix: "<scheme>", storage: SecureStore })],
})

export const api = hc<AppType>(apiUrl, {
  fetch: fetchOrProblem,
  headers: async () => ({ Cookie: await authClient.getCookie() }),
  init: { credentials: "omit" },
})
```

`credentials: "omit"`: `"include"` can change the cookie that the header sets (Better Auth, "Expo Integration").

```ts
// src/features/auth/data.ts
export async function signInWithGoogle() {
  const response = await GoogleOneTapSignIn.signIn()
  if (!isSuccessResponse(response) || !response.data.idToken) return // cancelled: stay on the screen
  const { error } = await authClient.signIn.social({ provider: "google", idToken: { token: response.data.idToken } })
  if (error) throw new ProblemError(error.message ?? "Sign-in failed")
}
```

- `authClient.useSession()` gives the session. On the phone it comes from SecureStore first, so the app opens with no spinner.
- The signed-in screens are in `<Stack.Protected guard={!!session}>` (`references/navigation.md`).
- Sign out: `authClient.signOut()`, `GoogleOneTapSignIn.signOut()`, then `queryClient.clear()`: the next user never sees the last user's data.
- Delete the account: `authClient.deleteUser()`. A Google user has no password, so Better Auth deletes only when the session is less than 1 day old (`freshAge`). An older session gets `SESSION_EXPIRED`: sign the user in again, then call it again.

## The user's part

Google Cloud gives three OAuth clients in one project: Web (its ID and secret go to the Worker), iOS, and Android (package name and SHA-1). The agent cannot make them. Give the user the link, `https://react-native-nitro-google-sign-in.github.io/docs/setup/google-cloud`, and the values that each needs.
