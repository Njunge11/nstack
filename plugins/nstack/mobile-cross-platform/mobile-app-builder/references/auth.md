# Sign-in

Better Auth on the Worker, with Google sign-in. The app gets a Google ID token with the native Google SDK, and Better Auth checks it. The phone keeps the session cookie in SecureStore.

```
bun add better-auth @better-auth/expo @better-auth/drizzle-adapter react-native-nitro-google-signin react-native-nitro-modules
bunx expo install expo-secure-store expo-network expo-linking expo-web-browser
```

- `app.json` `plugins`: `["react-native-nitro-google-signin", { "iosUrlScheme": "com.googleusercontent.apps.<iOS client ID>" }]`, always. During prebuild the plugin adds the modular headers that `AppCheckCore` needs to the Podfile: without the plugin, `pod install` fails. It refuses to run without `iosUrlScheme`, so the iOS client ID comes before the first native build (The user's part).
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
- The four values: in `Env["Bindings"]` in `src/server/db.ts`, in `.env.local`, and on the Worker. Pipe each one from `.env.local`, so that it never shows: `grep '^<NAME>=' .env.local | cut -d= -f2- | bunx wrangler secret put <NAME>`. `BETTER_AUTH_SECRET` is `openssl rand -base64 32`. `BETTER_AUTH_URL` is the Worker's URL, and `http://localhost:8787` in `.env.local`.
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`: in `.env.local`, as GitHub variables (piped the same way into `gh variable set <NAME>`), and in the `env` of the update job in `.github/workflows/ci.yml`, next to `EXPO_PUBLIC_API_URL`.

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
  // signIn() only restores an earlier sign-in: with no saved account, it opens nothing.
  let response = await GoogleOneTapSignIn.signIn()
  if (isNoSavedCredentialFoundResponse(response)) response = await GoogleOneTapSignIn.createAccount()
  if (isNoSavedCredentialFoundResponse(response)) response = await GoogleOneTapSignIn.presentExplicitSignIn()
  if (!isSuccessResponse(response) || !response.data.idToken) return // cancelled: stay on the screen
  const { error } = await authClient.signIn.social({ provider: "google", idToken: { token: response.data.idToken } })
  if (error) throw new ProblemError(error.message ?? "Sign-in failed")
}
```

- `authClient.useSession()` gives the session. The native splash stays until it is known (Expo Router, "Authentication"):

```tsx
// src/features/auth/SplashScreenController.tsx, rendered next to the root Stack
void SplashScreen.preventAutoHideAsync() // SplashScreen of expo-router

export function SplashScreenController() {
  const session = useSession()
  // Not isRefetching: Better Auth sets it when the first request starts, before the answer.
  if (!session.isPending) SplashScreen.hide()
  return null
}
```

- The root layout always renders its `Stack`, never `null` while the session loads: each return to the app reloads the session, with `isPending` true while signed out, and a `null` blanks the screen.
- The signed-in screens are in `<Stack.Protected guard={!!session}>` (`references/navigation.md`).
- Sign out: `authClient.signOut()`, `GoogleOneTapSignIn.signOut()`, then `queryClient.clear()`: the next user never sees the last user's data.
- Delete the account: `authClient.deleteUser()`. A Google user has no password, so Better Auth deletes only when the session is less than 1 day old (`freshAge`). An older session gets `SESSION_EXPIRED`: sign the user in again, then call it again.

## The user's part

Only the user can make the Google OAuth clients. Give these steps in the report of the slice, with `<app name>` and `<app id>` (`ios.bundleIdentifier` of `app.json`) filled in:

1. Open https://console.cloud.google.com/auth/clients. Pick the app's project, or create one. If Google asks you to register the app first (Get started): app name `<app name>`, your email as the support email and the contact email, audience External.
2. Create client → Application type "Web application", name `<app name> web`. Add no origin and no redirect URI. Copy the Client ID and the Client secret: Google shows the secret only now. Only this client has a secret.
3. Create client → "iOS", Bundle ID `<app id>`. Copy the Client ID. An iOS client has no secret.
4. Only for an app with Android: in `app/`, run `bunx expo prebuild --platform android` if `android/` is missing, then `keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android`. Create client → "Android", Package name `<app id>`, SHA-1 the `SHA1` line. The app's release build is signed with this key. A store release needs the SHA-1 of its own key too.
5. While the app is in Testing, only test users can sign in: at https://console.cloud.google.com/auth/audience, add each Google account under Test users (at most 100).
6. Put the values in `app/.env.local`, then tell the agent. Do not paste the secret in the chat.

```
GOOGLE_WEB_CLIENT_ID=<Web client ID>
GOOGLE_CLIENT_SECRET=<Web client secret>
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<Web client ID>
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=<iOS client ID>
```
