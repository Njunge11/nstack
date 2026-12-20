# Notifications

Push notifications go through the Expo push service. The Worker sends them from a Cron Trigger.

```
bunx expo install expo-notifications
```

Add `"expo-notifications"` to `plugins` in `app.json`.

## The token

```ts
// src/features/notifications/data.ts
export async function registerForPush() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", { name: "default", importance: Notifications.AndroidImportance.MAX })
  }
  let { status } = await Notifications.getPermissionsAsync()
  if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync())
  if (status !== "granted") return
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })
  await call(api.notifications.tokens.$put({ json: { token } }))
}
```

- Ask for the permission on the screen where the design asks, not when the app opens.
- Android 13 shows the permission prompt only after a channel exists: the channel comes first.
- The Worker keeps each token in a `push_tokens` table: `token` unique, `userId` with `onDelete: "cascade"`. The `PUT` is an upsert, so a token that moves to another user follows the last sign-in.
- Sign out deletes the token of the phone first.

## A tap opens its screen

Each notification carries `data: { url }`, a route of the app. In `src/app/_layout.tsx` (Expo, "Handle push notifications with navigation"):

```ts
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
})

// A tap while the app runs. The listener lives at module scope: no Effect.
function open(notification: Notifications.Notification) {
  const url = notification.request.content.data?.url
  if (typeof url !== "string") return
  Notifications.clearLastNotificationResponse()
  router.push(url)
}
Notifications.addNotificationResponseReceivedListener((response) => open(response.notification))

// A tap that opened a closed app fires no listener: the root layout redirects to its url
// when the stack first draws.
function tappedUrl() {
  const url = Notifications.getLastNotificationResponse()?.notification.request.content.data?.url
  return typeof url === "string" ? url : undefined
}
```

- In the root layout: `const [tapped] = useState(tappedUrl)`, then `{tapped ? <Redirect href={tapped} /> : null}` inside the guard that the url needs, and `Notifications.clearLastNotificationResponse()` in the handler that leaves that screen.
- The root layout never returns `null`, or the tap goes unhandled.

## Send

`POST https://exp.host/--/api/v2/push/send`: a JSON array of at most 100 messages, `{ to, title, body, data: { url } }`. Header `Authorization: Bearer ${env.EXPO_ACCESS_TOKEN}`.

- The answer has one ticket per message, in the same order. Save the `id` of each `ok` ticket.
- A ticket or a receipt with `details.error` `DeviceNotRegistered`: delete that token.
- 429 or 5xx: retry with exponential backoff. 400: the payload is wrong; do not retry.
- Receipts: `POST https://exp.host/--/api/v2/push/getReceipts` with `{ ids }`, at most 1000, at least 15 minutes after the send. Expo deletes them after 24 hours.

## Schedule

`wrangler.jsonc`: `"triggers": { "crons": ["0 * * * *"] }`. `src/server/index.ts` exports the handler next to the app (Hono, "Cloudflare Workers"):

```ts
export default {
  fetch: app.fetch,
  // A Worker cannot keep a socket between runs: one client per run.
  async scheduled(_controller: unknown, env: Env["Bindings"]) {
    const client = new Client({ connectionString: env.DATABASE_URL })
    await client.connect()
    try {
      await sendDue(drizzle({ client, relations }), env)
    } finally {
      await client.end()
    }
  },
}
```

- Cron Triggers run in UTC. A time that the user picks ("each day at 7 pm") is in the user's time zone: keep the IANA zone in the user's row, run each hour, and send to the users whose local time it is.
- The same run gets the receipts of the tickets of the last run.
- A new or changed trigger takes up to 15 minutes to start.
- Run it locally: `curl "http://localhost:8787/cdn-cgi/local/scheduled"` while `bun run dev` runs.

## The user's part

Only the user can make the push credentials. Give these steps in the report of the slice, with `<app id>` filled in. Push works on a development or release build, not in Expo Go.

Android:
1. At https://console.firebase.google.com, create a project, or pick the app's project. Add an Android app with the package name `<app id>`.
2. Download `google-services.json` and put it in `app/`. The agent adds `"googleServicesFile": "./google-services.json"` to `android` in `app.json`.
3. In Firebase: Settings → Service accounts → Generate new private key → Generate key. Keep the JSON file out of the repo.
4. In `app/`, run `bunx eas-cli@latest credentials`, then: Android → production → Google Service Account → Manage your Google Service Account Key for Push Notifications (FCM V1) → Set up a Google Service Account Key for Push Notifications (FCM V1) → Upload a new service account key. Give it the JSON file.

iOS (a paid Apple Developer account):
1. In `app/`, run `bunx eas-cli@latest credentials`, then: iOS → the build profile → Push Notifications: Manage your Apple Push Notifications Key. Make a new key, or use an existing one. An Apple account has at most 2 push keys.

The push token of the Worker:
1. At https://expo.dev/settings/access-tokens, turn on enhanced push security, and create a token. Put it in `app/.env.local` as `EXPO_ACCESS_TOKEN=<token>`, then tell the agent. Do not paste it in the chat. The agent puts it on the Worker with `bunx wrangler secret put EXPO_ACCESS_TOKEN`.
