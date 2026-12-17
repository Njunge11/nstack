---
name: mobile-app-scaffold
description: Sets up a new cross-platform mobile app with Expo SDK 58, Expo Router and bun, for iOS and Android, built on the project's own design system (tokens.json, Google fonts, SVG logos and icons), with a Hono API on Cloudflare Workers and Drizzle on Postgres in the same folder, a hello feature through every layer from the screen to Postgres, development builds, lint, a route test, and a Maestro test that proves the app shows a row of the database on both. Use when the user asks to scaffold, set up, start, create or bootstrap a mobile app, an Expo app, a React Native app, an iOS app or an Android app, even when they only name the app. Use it also when the user asks to add Android or iPhone to an app that this skill made, or gets a second kind of phone.
hooks:
  PostToolUse:
    - matcher: "mcp__claude-artifacts__read_asset"
      hooks:
        - type: command
          command: 'node "${CLAUDE_PLUGIN_ROOT}/mobile-cross-platform/mobile-app-scaffold/scripts/save-asset.mjs"'
---

# Mobile cross-platform scaffold

Inputs, from the user's message: the app name, the app id (`com.<owner>.<app>`), which is both the Android package and the iOS bundle id, the claude.ai link of the design system, and the link of the screen designs. Never ask for a token or the `DATABASE_URL` in the chat. The services are made with the user's tokens in `~/.config/nstack/credentials.env`, once per Mac (step 13). The app goes in the `app/` folder of the repo.

An app folder that this skill made is there already, and the user asks for Android or iPhone: do only [Add a platform](#add-a-platform).

Before step 1, ask for all that the request does not give, in one message: the app name, the app id, and "Which phones do you want the app on?" with the choices iPhone, Android and both. The answer to the last one is `<platforms>` below: `ios`, `android` or `ios android`. It decides what is installed on the Mac, what is built and tested, and which phone gets the app. The code, the app ids, CI and the updates are always for both, so the other one can come later with no code change.

Then tell the user what applies: for iPhone, a Mac with no simulator downloads about 8 GB; for Android, the first release build takes about 15 minutes. Long commands: the Bash tool stops a command after 10 minutes. Run step 1 and each build of step 14 with `run_in_background`, the output in a log file, never through `tail`. Read the log when the user asks how far it is.

Commit each step when its Pass holds, so a stopped run keeps its work. From `app/`: `git -C .. add <paths> && git commit -m "<message>"`. Name the paths: `git add -A` takes the user's other changes.

| Step | Paths | Message |
|---|---|---|
| 2 | `app` | `feat(app): create the Expo app from the SDK 58 template` |
| 3 | `app` | `feat(app): the build and test commands` |
| 4 | `design-system designs` | `docs: the design system and the screen designs` |
| 5, 6 | `app` | `feat(app): the app config and its packages` |
| 7 | `app` | `feat(app): the theme and fonts from the design system` |
| 8 | `app` | `feat(app): the icons and logos from the design system` |
| 9, 10 | `app` | `feat(hello): the hello feature from the screen to Postgres` |
| 11 | `app lefthook.yml renovate.json .github` | `chore(app): lint, format, git hooks and ci` |
| 14 | `app` | `test(app): the app shows the hello row on <platforms>` |
| 17 | `app` | `feat(app): the job that keeps the phones on the newest build` |

A fix that step 12, 13 or 14 needs is its own commit: `fix(app): <what it fixes>`.

## Steps

### 1. Set up the machine
```bash
bash ${CLAUDE_SKILL_DIR}/scripts/setup.sh <platforms> > /tmp/setup.log 2>&1
```
It installs what is missing for those platforms only, then starts an iOS simulator, an Android emulator, or both. Steps 2 to 13 need no device, only bun and node, which it installs first: do them while it runs. When it ends, read the last lines of the log:
- `OK: ...`: each device is up. Step 14 needs the emulator's serial in this line.
- `PAIR: iPhone` or `PAIR: Android`: this Mac cannot install on that phone yet. Show the user the steps of [Pair a phone](#pair-a-phone) now, and go on without waiting: step 17 installs the app when the phone is paired by then, and the hourly job does it later.
- `YOU: ...`: a step that only the user can do, such as installing Xcode (it needs their Apple ID). Show the user that line, wait until they say it is done, then run the script again.
- `FAILED: ...` or anything else: read the error and fix it before step 14.

### 2. Create the app
```bash
bunx create-expo-app@latest app --template default@sdk-58 --no-agents-md
cd app && echo n | bun run reset-project
npm pkg delete scripts.reset-project
bun remove expo-device expo-glass-effect expo-image expo-status-bar expo-web-browser
```
The template has Expo Router, TypeScript, `expo-font` and `@expo/ui`. `reset-project` deletes the sample screens and the `scripts/` folder, and leaves `src/app/index.tsx` and `src/app/_layout.tsx`. The packages removed were for the sample screens only: knip (step 11) fails on a package that no file uses. A feature adds what it needs again with `bunx expo install`.
Pass: `src/app/` holds those two files only.

### 3. Commands
A new shell has no Android or Java paths, so each command loads them from `scripts/env.sh`:
```bash
mkdir -p scripts && cp ${CLAUDE_SKILL_DIR}/scripts/env.sh ${CLAUDE_SKILL_DIR}/scripts/icons.sh ${CLAUDE_SKILL_DIR}/scripts/connect.mjs scripts/
npm pkg set scripts.ios=". ./scripts/env.sh && expo run:ios" \
  scripts.android=". ./scripts/env.sh && expo run:android" \
  scripts.build:ios=". ./scripts/env.sh && expo run:ios --configuration Release --no-bundler" \
  scripts.build:android=". ./scripts/env.sh && expo run:android --variant release --no-bundler" \
  scripts.test:ios=". ./scripts/env.sh && maestro test --platform ios .maestro/" \
  scripts.test:android=". ./scripts/env.sh && maestro test --platform android .maestro/" \
  scripts.icons="sh scripts/icons.sh" \
  scripts.connect="bun scripts/connect.mjs"
```
`--no-bundler` ends a build after the install; without it the command starts Metro and never ends. The daily `ios` and `android` keep Metro.
From here on, build and test only with `bun run <script>`, so the user and the agent run the same commands.

### 4. Download the design system and the designs
With the claude.ai artifact tools, on the design system link:
- `read_file` with `paths` `project/tokens.json` and `project/design-system.json`: it saves them to disk. Copy both to `design-system/` at the repo root, before the next line: the hook reads `design-system.json`.
- `read_asset` the `blob` id of each file in `assetGroups.<Group>.files`, many calls in one message. This skill's hook (`scripts/save-asset.mjs`) writes each SVG to `design-system/assets/<Group>/<name>`, compares its `sha256` and answers `Saved ...`. When an answer is the SVG itself, the hook did not run: write that file yourself and compare `shasum -a 256` with the `sha256` of the answer.

On the designs link: `list_files`, then `read_file` with `paths` `project/canvas.json` and each `project/*.dc.html`, at most 32 paths in a call. Copy to `designs/` only `canvas.json` and the board files that its `boards` names: the save folder can hold old files.

Pass: `design-system/tokens.json`, one file per asset record with the same `sha256`, and one `designs/*.dc.html` per board of `canvas.json`.

### 5. Set the app config
In `app.json`: `name` is the app name, `slug` and `scheme` are the app name in kebab-case, `android.package` and `ios.bundleIdentifier` are the app id. Remove the `web` block: the app is for phones, and its script too:
```bash
npm pkg delete scripts.web
```
For EAS Update, add to `expo`:
```json
"runtimeVersion": { "policy": "fingerprint" },
"updates": { "requestHeaders": { "expo-channel-name": "production" } }
```
An update reaches only a build with the same fingerprint of its native code. A build made on the Mac, not by EAS Build, takes its channel from this header.

### 6. Install
```bash
bunx expo install expo-dev-client react-native-svg expo-updates @sentry/react-native
bunx expo install @expo-google-fonts/<family>   # one per family in tokens.json type.families, e.g. bricolage-grotesque
```
`bunx expo install` picks the version that fits SDK 58. Never `bun add` an Expo package. `Blocked 2 postinstalls` is `@sentry/cli`: leave it, its binary comes from its platform package.
Pass: `bunx expo config --type public` shows `policy: 'fingerprint'` and `'expo-channel-name': 'production'`.

### 7. Theme and fonts from the design system
```bash
node ${CLAUDE_SKILL_DIR}/scripts/theme-from-tokens.mjs ../design-system/tokens.json .
```
It writes `src/theme.ts` (`colors`, `space`, `radius`, `shadow`, `type`) and puts each font file in the `expo-font` plugin of `app.json`, which embeds the fonts in the build. A screen takes each value from `src/theme.ts`: never a raw colour or size.
```tsx
import { colors, type } from "@/theme"
<Text style={[type.body, { color: colors.navy }]}>Logged it.</Text>
```
Pass: the script prints `Wrote src/theme.ts`. If it prints `Missing font packages`, run the command it gives, then run it again.

### 8. Icons and logos
```bash
cp ${CLAUDE_SKILL_DIR}/assets/.svgrrc.json .
bun add -d --exact @svgr/cli@8.1.0
bun run icons
```
`.svgrrc.json` keeps the `viewBox` (Android needs it to scale) and drops `xmlns` (`react-native-svg` has no such prop). `bun run icons` writes `src/components/icons/` again from `../design-system/assets`, with one `index.ts` for all. Run it after each change of the design system.
Pass: one `.tsx` per SVG, each with a `viewBox`, and `src/components/icons/index.ts`.

### 9. The hello feature
One row of the database on the first screen, through each layer: `HelloScreen` → `data.ts` → `routes.ts` → `service.ts` → `repo.ts` → Postgres. Copy the finished files, then install what they use:
```bash
cp -R ${CLAUDE_SKILL_DIR}/assets/skeleton/. .
echo ".wrangler/" >> .gitignore   # the local state of wrangler dev
bun add hono drizzle-orm@rc pg @tanstack/react-query zod @hono/zod-validator
bun add -d wrangler drizzle-kit@rc @types/pg @electric-sql/pglite vitest concurrently
npm pkg set scripts.api="wrangler dev --ip 0.0.0.0" \
  scripts.dev="concurrently -k -n api,app \"bun run api\" \"bun run start\"" \
  scripts.test="vitest run" \
  scripts.db:generate="drizzle-kit generate" \
  scripts.db:migrate="drizzle-kit migrate"
printf 'DATABASE_URL=\nEXPO_PUBLIC_SENTRY_DSN=\nSENTRY_ORG=\nSENTRY_PROJECT=\nSENTRY_AUTH_TOKEN=\n' > .env.local
git check-ignore -q .env.local && echo ignored
```
Pass of the last line: it prints `ignored`. Step 13 fills `DATABASE_URL`, and step 16 the Sentry lines. Until then a build sends no crash report and skips the upload.

Then:
- `app.json`: add `"./plugins/release-localhost"` to `plugins`. An Android release build refuses plain HTTP; the plugin allows `http://localhost` only, for step 14.
- `wrangler.jsonc`: `name` is `<slug>-api`.
- `HelloScreen.tsx` uses `colors.page` and `type.title`: when `src/theme.ts` names them differently, use its page colour and its largest title.

The Worker is `src/server/index.ts`, with one Postgres client per request (`src/server/db.ts`). The input rules of a feature are one Zod file, `input.ts`, tied to its table with `satisfies`: the phone checks them before it sends, and the route checks them again with `zValidator("json", schema, rejectInvalid)` (`src/server/validate.ts`), which answers a 422 problem listing each field. Every error leaves the Worker as an RFC 9457 problem (`src/server/errors.ts`): a service throws `AppError`; any other error is a 500 with no detail, logged with the request id. Workers Logs and traces are on in `wrangler.jsonc`. On the phone, Sentry (`src/app/_layout.tsx`, `metro.config.js`) reports each crash: an error that a screen throws while it draws (Expo Router's `ErrorBoundary` shows a retry screen and passes the error to Sentry), an unhandled promise, and a native crash. A release build uploads its source maps and debug symbols when `SENTRY_AUTH_TOKEN` is set; `scripts/env.sh` turns the upload off when it is not, as the build fails without it. Each `eas update` uploads the source maps of its JavaScript (`ci.yml`). Each service and repo function is a plain exported function whose body is one `return span("<feature>.<layer>.<function>", { ...each parameter }, async () => { ... })` (`src/server/tracing.ts`): a span with its input, output and error, secrets redacted, nested under its caller; the connection and each query are spans too. The app calls it with `hc<AppType>` (`src/lib/api.ts`) at `EXPO_PUBLIC_API_URL`, or else at port 8787 of the computer that serves the app; `data.ts` reads each answer with `call(...)`, which throws a `ProblemError` for a problem or no answer. Lint keeps it so: a route reads input only from `c.req.valid(...)` and never catches, `data.ts` never calls `.json()`, each span has the right name and every parameter, and no feature file has a function that returns a function or an object of functions. `@rc`: the Drizzle docs install 1.0.
Pass: `src/app/index.tsx` renders `HelloScreen`.

### 10. Migrations
```bash
bun run db:generate --name=greetings
bun run db:generate --custom --name=first-greeting
echo "INSERT INTO greetings (text) VALUES ('Hello from the database');" > drizzle/*_first-greeting/migration.sql
```
Pass: `drizzle/` holds two folders; the second `migration.sql` is the one `INSERT`.

### 11. Lint, format, git hooks and CI
The lint is oxlint with the nstack rules, from the npm package `@njungching/oxlint-config`. Never run `expo lint`: it sets up ESLint. The formatter is `bun fmt`, the type check `bun check`.
```bash
bun add -d --exact oxlint@1.98.0 oxlint-tsgolint@7.0.2009 @njungching/oxlint-config
cp ${CLAUDE_SKILL_DIR}/assets/oxlint.config.mts ${CLAUDE_SKILL_DIR}/assets/bunfig.toml .
node -e 'const f="tsconfig.json",t=JSON.parse(require("fs").readFileSync(f));t.compilerOptions.noUncheckedIndexedAccess=true;require("fs").writeFileSync(f,JSON.stringify(t,null,2)+"\n")'
npm pkg set scripts.lint=oxlint scripts.format="bun fmt" scripts.typecheck="bun check"
bun fmt
bun add -d lefthook @commitlint/cli @commitlint/config-conventional
cp ${CLAUDE_SKILL_DIR}/assets/commitlint.config.mjs .
bun add -d knip jscpd
cp ${CLAUDE_SKILL_DIR}/assets/knip.jsonc .
cp ${CLAUDE_SKILL_DIR}/assets/jscpd.json .jscpd.json
npm pkg set scripts.unused=knip scripts.duplicates=jscpd
cp ${CLAUDE_SKILL_DIR}/assets/lefthook.yml ..
bunx lefthook install
mkdir -p ../.github/workflows && cp ${CLAUDE_SKILL_DIR}/assets/github/ci.yml ../.github/workflows/ci.yml
cp ${CLAUDE_SKILL_DIR}/assets/renovate.json ..
```
`bunfig.toml` keeps `bun fmt` off the generated files: `drizzle/`, the icons and `src/theme.ts`.
The code quality limits, each from its published source:
- cyclomatic complexity 10 (McCabe, NIST SP 500-235) and cognitive complexity 15 (SonarSource's default): rules of the oxlint config.
- duplicate code at most 3% of `src/` (SonarQube's default gate), with jscpd's default clone of 50 tokens: `.jscpd.json`. The generated icons and theme are left out.
- no unused file, export or dependency: knip. `knip.jsonc` reads the hooks at the repo root and skips `lefthook`, which its own install script uses. A part of a shared file that a feature is meant to use, but no file uses yet, carries `/** @public */` (`AppError`).
- no secret in a commit: betterleaks, installed by step 1.
- no promise that no one awaits (`typescript/no-floating-promises`, `no-misused-promises`): its error would reach neither `onError` nor the screen. These rules need types: `options.typeAware` in `oxlint.config.mts` and `oxlint-tsgolint`. oxlint does not check a JSX prop with them: an `async` function given to `onPress` is not caught, but a promise left unawaited inside it is.
- no unchecked index: `noUncheckedIndexedAccess` in `tsconfig.json` makes `rows[0]` possibly `undefined`.
- packages kept up to date: Renovate (`renovate.json` at the repo root). Each Monday it tests each update on a `renovate/**` branch, after the release is 3 days old; when the `check` job passes, it pushes the update to `main` with no PR, and the deploy follows. One that fails opens a PR. Expo's packages are left out: they move with the SDK (`bunx expo install --fix`), and `bunx expo install --check` in CI fails on any that do not match it. `oxlint`, `oxlint-tsgolint` and the config move as one group.
- no high or critical advisory in a dependency: `bun audit --audit-level=high`. A new app has moderate advisories inside Expo's own dependencies, which Expo's version ranges block from a fix.

`lefthook.yml` is at the repo root and runs in `app/`. A commit scans the staged changes for secrets, lints, formats and type checks the staged files of `app/`, and checks the message; a push runs the tests, `bun run unused`, `bun run duplicates` and `bun audit --audit-level=high`. A commit with no file of `app/` skips all but the secret scan.
`ci.yml` runs on each push to `main` and to a `renovate/**` branch: the `check` job (the secret scan of every commit, lint, `bun check`, `bun fmt --check`, the tests, knip, jscpd, `bun audit`, `bunx expo install --check`); on `main` only, it then runs the `deploy` job (`db:migrate`, `wrangler deploy`), then the `update` job (`eas update` to the `production` channel, after the API it calls). `deploy` and `update` each have a concurrency group: one at a time, never cancelled; a waiting one gives way to a newer one, which holds its commits.
Pass: `bun fmt --check` prints `All ... files are formatted`, and `bunx lefthook install` prints `sync hooks:` with `pre-commit`, `commit-msg` and `pre-push`, in any order.
oxlint is pinned: the config's own rules (`nstack/...`) use oxlint's JS plugins, which are alpha. An existing project gets new rules with `bun add -d --exact @njungching/oxlint-config@latest oxlint@<version> oxlint-tsgolint@<version>`, with the versions of its `peerDependencies`.

### 12. Check
```bash
bun run lint && bun check && bun fmt --check && bun run test && bun run unused && bun run duplicates && bun audit --audit-level=high
betterleaks git --redact ..
```
`bun run test` runs every migration on an in-memory Postgres (PGlite) once per run (`src/server/test-db-setup.ts`), and `testApp()` gives each test a new copy of it: no server to start, and no test sees the rows of another.
Pass: each exits with 0; the tests print `8 passed`, knip prints nothing, jscpd prints `Found 0 clones.`, betterleaks prints `no leaks found`, and `bun audit` prints `No vulnerabilities found`.

### 13. Database
```bash
bun run connect database
```
It reads the tokens of `~/.config/nstack/credentials.env`. For each one missing it prints a `YOU:` line with the page that makes it: show the user those lines, wait until they say done, and run it again. The tokens are made once per Mac. A `YOU:` line also comes when the Supabase org has no free project slot. It makes a Supabase project named after the app, in the org's region, writes its pooler URL in `.env.local`, and runs the migrations. Never read, print or `source` `.env.local` or the credentials file.
Pass: it prints `Supabase: migrations applied`.

### 14. Build and prove it shows the row
Step 1 must have printed `OK:`. Build each of `<platforms>`, one at a time, in the background. `<serial>` is the emulator's serial in the `OK:` line, such as `emulator-5554`: without it, Expo takes the first device, which can be the user's phone.
```bash
bun run build:ios > /tmp/build-ios.log 2>&1
bun run build:android --device <serial> > /tmp/build-android.log 2>&1
```
Write `.maestro/hello.yaml`. The app id is the same on both, so one flow is enough:
```yaml
appId: <app id>
---
- launchApp:
    clearState: true
- assertVisible: "Hello from the database"
```
A release build calls `http://localhost:8787`. Start `bun run api` with `run_in_background`, then:
```bash
bun run test:ios
. scripts/env.sh && adb -s <serial> reverse tcp:8787 tcp:8787   # the emulator's localhost is not the Mac's
. scripts/env.sh && adb -s <serial> shell am force-stop <app id>   # the build left the app open: a test that starts while Android closes it can fail
bun run test:android --device <serial>
```
Stop `bun run api`.
Pass: each run prints `1/1 Flow Passed`. A flow finds an element by its text first; `testID` only for an element with no text.

### 15. Stop the devices
```bash
bash ${CLAUDE_SKILL_DIR}/scripts/stop-devices.sh
```
It stops what step 1 started and the Gradle daemon; a device that was up before step 1 stays up. Pass: it prints `OK: stopped`.

### 16. Connect the services
Commit first: the run pushes.
```bash
bun run connect     # with run_in_background; its last line names the CI result
```
It makes the private GitHub repo, a Sentry project, the Expo project (`eas init`, `eas update:configure`) and the Cloudflare Worker (`wrangler deploy`, then its `DATABASE_URL` secret), and checks that the Worker answers `/hello` from the database. It sets the GitHub secrets (`DATABASE_URL`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `EXPO_TOKEN`, `SENTRY_AUTH_TOKEN`) and variables (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`) from files only the user can read, commits `app.json`, pushes to `main`, and watches the CI run of that push. Each part skips what is done: after a failure, fix it and run it again. A Sentry token with no `org:write`, in an org that turns off project creation by members, gives a `YOU:` line: the rest goes on with no crash reports, and that line goes in the last message.
Pass: `Cloudflare: the Worker answers ... {"text":"Hello from the database"}` and `CI: passed`.

### 17. The job that keeps your phones on the newest build
```bash
cp ${CLAUDE_SKILL_DIR}/scripts/phone-sync.sh ${CLAUDE_SKILL_DIR}/scripts/phones.sh ${CLAUDE_SKILL_DIR}/assets/phone-sync.plist scripts/
echo "phone-sync.env" >> .gitignore
printf 'EXPO_PUBLIC_API_URL="%s"\n' "$(gh variable get EXPO_PUBLIC_API_URL)" > phone-sync.env
git check-ignore -q phone-sync.env && echo ignored
```
Commit, then `git push`: step 16 pushed the rest. Then, with `run_in_background` (the first build takes about 10 minutes):
```bash
bash scripts/phone-sync.sh && bash scripts/phone-sync.sh install
```
Each hour, launchd runs `scripts/phone-sync.sh` from this checkout. It finds each paired phone itself: each iPhone that Xcode paired, each Android phone with wireless debugging on that adb paired, and the team of the Mac's Apple Development certificate. It fetches `origin/main` into its own worktree (`~/Library/Caches/phone-sync/<repo>/main`), never yours. A phone gets a new release build, made after `expo prebuild --clean` with `EXPO_PUBLIC_API_URL` of `phone-sync.env`, only when the runtime version of `main` differs from the installed one, or, on an iPhone, when its free signing (7 days) ends within 2 days. A JavaScript change comes by `eas update`, not by this job. A phone off the Wi-Fi, or a busy Mac, waits for the next hour. It takes the Sentry values from `.env.local`. Each decision is one line of `~/Library/Logs/local.phone-sync.<repo>.log`.
Pass: `installed runtime ...` for each paired phone, or `no paired phone`, and `OK: local.phone-sync.<repo> runs each hour`. A phone that does not answer (locked, off the Wi-Fi) gets the app at the next hour. A phone paired later gets the app at the next hour too.

### 18. Last message
Only this, filled in:
```
iOS: 1/1 Flow Passed on <simulator>        (only when built)
Android: 1/1 Flow Passed on <emulator>     (only when built)
On your phone: <each phone that step 17 installed on>
Commit: <short hash> <subject>
Daily work: `bun run ios` or `bun run android` once (the debug build with the dev client), then `bun run dev` (the API and Metro). Build again after a native package, `app.json` or a font changes. After a design system change: `bun run icons`. A push to `main` sends the JavaScript to the release build on your phone; it shows on the second start.
Once for your GitHub account: install Renovate at github.com/apps/renovate with "All repositories"; each new repo then has it.
Not paired yet: <iPhone or Android, with the steps of "Pair a phone">; the hourly job then installs the app by itself.
To get the app on the other kind of phone later, ask: "add Android" or "add iPhone".
```

## Pair a phone
Once per phone. Only the user can do it; show the steps of that phone:
- iPhone: plug it in by cable, tap Trust, turn on Settings → Privacy & Security → Developer Mode. In Xcode → Settings → Apple Accounts, add your Apple ID, then Manage Certificates → + → Apple Development. Unplug it: it stays reachable on the same Wi-Fi. The first app from your Apple ID opens only after Settings → General → VPN & Device Management → your Apple ID → Trust.
- Android: Settings → Developer options → Wireless debugging → on, with "always allow on this network". Pair using pairing code, then `adb pair <ip>:<port>` and the code.

## Add a platform
The app has it already: only the Mac, the test and the phone are new. `<platforms>` is the new one only.
1. Step 1.
2. Step 14, with the flows that `.maestro/` holds now in place of `hello.yaml`. A flow that fails only on the new platform is a fault of the app: fix it.
3. Step 15.
4. From `app/`, with `run_in_background`: `bash scripts/phone-sync.sh && bash scripts/phone-sync.sh install`. Pass: as in step 17.
5. The last message of step 18, with the lines of the new platform only.

## Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| `SDK location not found` | The build ran without `scripts/env.sh` | Build with `bun run`, not `bunx expo` |
| `Unsupported class file major version` | The build used a JDK other than 17 | Same: `scripts/env.sh` sets `JAVA_HOME` to JDK 17 |
| `No connected devices` | The emulator or the simulator stopped | Run step 1 again |
| `xcodebuild requires Xcode` or `pod: command not found` | The iOS setup is not done | Run step 1; do its `YOU:` line |
| A build does not end after the install | The script has no `--no-bundler` | Step 3 |
| `Property 'xmlns' does not exist` | The icons were made without `.svgrrc.json` | Step 8 |
| Text shows in the system font | The font changed after the last build | Build again (step 14) |
| `Element not found` in Maestro | The text differs, or the app shows the dev menu | Use the release build; match the exact text |
| `.wrangler/state/...` in a commit | `.gitignore` has no `.wrangler/` | Step 9 |
| `url: undefined` from `drizzle-kit` | `DATABASE_URL` is empty in `.env.local` | `bun run connect database` (step 13) |
| The test gets `500`: `The greetings table has no row` | The `INSERT` was appended to the comment line of the custom migration | Step 10: write the file with `>` |
