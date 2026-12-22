---
name: mobile-app-scaffold
description: Sets up a new Expo app for iOS and Android, with a Hono API on Cloudflare Workers and Drizzle on Postgres, built on the project's design system, and proves on a phone that it shows a row of the database. Use when the user asks to scaffold, set up, start, create or bootstrap a mobile app, an Expo app, a React Native app, an iOS app or an Android app, even when they only name the app. Use it also to add Android or iPhone to an app that this skill made, or to delete, remove or tear down such an app with its repo and services.
hooks:
  PostToolUse:
    - matcher: "mcp__claude-artifacts__read_asset"
      hooks:
        - type: command
          command: 'node "${CLAUDE_PLUGIN_ROOT}/mobile-cross-platform/mobile-app-scaffold/scripts/save-asset.mjs"'
---

# Mobile cross-platform scaffold

## Before you start

Inputs, from the user's message:
- The app name.
- The app id, `com.<owner>.<app>`. It is the Android package and the iOS bundle id.
- The claude.ai link of the design system.
- The link of the screen designs.

Rules:
- An app folder that this skill made is there, and the user asks for Android or iPhone: do only [Add a platform](#add-a-platform).
- The user asks to delete, remove or tear down an app that this skill made: do only [Delete the app](#delete-the-app).
- Ask for all that the request does not give, in one message: the app name, the app id, and "Which phones do you want the app on?" (iPhone, Android or both). The answer is `<platforms>`: `ios`, `android` or `ios android`.
- The code, the app ids, CI and the updates are always for both platforms.
- Never ask for a token or the `DATABASE_URL` in the chat.
- The app goes in the `app/` folder of the repo.
- Run step 1 and each build of step 14 with `run_in_background`, the output in a log file, never through `tail`. The Bash tool stops a command after 10 minutes.

## Commits

Commit each step when its Pass holds. From `app/`: `git -C .. add <paths> && git commit -m "<message>"`. Name the paths: `git add -A` takes the user's other changes.

| Step | Paths | Message |
|---|---|---|
| 2 | `app CLAUDE.md` | `feat(app): create the Expo app from the SDK 58 template` |
| 3 | `app` | `feat(app): the build and test commands` |
| 4 | `design-sources.json design-system designs` | `docs: the design system and the screen designs` |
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

- Do steps 2 to 13 while it runs.
- When it ends, read the last lines of the log:
  - `OK: ...`: each device is up. Keep the emulator serial for step 14.
  - `PAIR: iPhone` or `PAIR: Android`: show the user [Pair a phone](#pair-a-phone), and go on.
  - `YOU: ...`: show the user the line, wait until they say done, and run the script again.
  - `FAILED: ...` or other: fix the error before step 14.

### 2. Create the app

```bash
[ "$(git rev-parse --show-toplevel 2>/dev/null)" = "$PWD" ] || git init -b main
bunx create-expo-app@latest app --template default@sdk-58 --no-agents-md
cd app && echo n | bun run reset-project
npm pkg delete scripts.reset-project
bun remove expo-device expo-glass-effect expo-image expo-status-bar expo-web-browser
cp ${CLAUDE_SKILL_DIR}/assets/CLAUDE.md ..
```

Pass: `src/app/` holds only `index.tsx` and `_layout.tsx`, and `../CLAUDE.md` is there.

### 3. Commands

```bash
mkdir -p scripts && cp ${CLAUDE_SKILL_DIR}/scripts/env.sh ${CLAUDE_SKILL_DIR}/scripts/icons.sh ${CLAUDE_SKILL_DIR}/scripts/connect.mjs ${CLAUDE_SKILL_DIR}/scripts/check-migrations.sh ${CLAUDE_SKILL_DIR}/scripts/check-boxes.sh scripts/
npm pkg set scripts.ios=". ./scripts/env.sh && expo run:ios" \
  scripts.android=". ./scripts/env.sh && expo run:android" \
  scripts.build:ios=". ./scripts/env.sh && expo run:ios --configuration Release --no-bundler --device generic --output dist/ios && xcrun simctl install booted dist/ios/*.app" \
  scripts.build:android=". ./scripts/env.sh && expo run:android --variant release --no-bundler" \
  scripts.test:ios=". ./scripts/env.sh && maestro test --platform ios .maestro/" \
  scripts.test:android=". ./scripts/env.sh && maestro test --platform android .maestro/" \
  scripts.icons="sh scripts/icons.sh" \
  scripts.connect="bun scripts/connect.mjs"
```

- From here on, build and test only with `bun run <script>`.

### 4. Download the design system and the designs

Design system link, with the claude.ai artifact tools:
1. `read_file` with `paths` `project/tokens.json` and `project/design-system.json`.
2. Copy both to `design-system/` at the repo root, before the next line.
3. `read_asset` the `blob` id of each file in `assetGroups.<Group>.files`, many calls in one message. The hook writes each SVG to `design-system/assets/<Group>/<name>` and answers `Saved ...`.
4. An answer that is the SVG itself: write the file yourself, and compare `shasum -a 256` with the `sha256` of the answer.
5. `list_files`, then `read_file` with `paths` of each file under `project/components/`, at most 32 paths in a call. Copy them to `design-system/components/`, in the same folders.

Designs link:
1. `list_files`.
2. `read_file` with `paths` `project/canvas.json` and each `project/*.dc.html`, at most 32 paths in a call.
3. Copy to `designs/` only `canvas.json` and the board files that its `boards` names.
4. `read_asset` each `/_blob/<id>` of those board files, many calls in one message. The answer names the image file that it saved (`source: <path>`): copy it to `designs/_blob/<id>`. An answer that is text: write it to that path yourself. Compare `shasum -a 256` of each file with the `sha256` of its answer.

Write `design-sources.json` at the repo root, with the two links: `{"designSystem": "<link>", "designs": "<link>"}`. The `mobile-app-builder` skill reads it to keep the copies the same as their sources.

Pass: `design-sources.json`, `design-system/tokens.json`, one file per asset record with the same `sha256`, each file of `project/components/` in `design-system/components/`, one `designs/*.dc.html` per board of `canvas.json`, and one `designs/_blob/<id>` with the same `sha256` per `/_blob/` id of the boards.

### 5. Set the app config

```bash
npm pkg delete scripts.web
```

In `app.json`:
- `name`: the app name.
- `slug` and `scheme`: the app name in kebab-case.
- `android.package` and `ios.bundleIdentifier`: the app id.
- Remove the `web` block.
- Add to `expo`:

```json
"runtimeVersion": { "policy": "fingerprint" },
"updates": { "requestHeaders": { "expo-channel-name": "production" } }
```

### 6. Install

```bash
bunx expo install expo-dev-client react-native-svg expo-updates @sentry/react-native
bunx expo install @expo-google-fonts/<family>   # one per family in tokens.json type.families
```

- Never `bun add` an Expo package.
- Ignore `Blocked 2 postinstalls`.

Pass: `bunx expo config --type public` shows `policy: 'fingerprint'` and `'expo-channel-name': 'production'`.

### 7. Theme and fonts

```bash
node ${CLAUDE_SKILL_DIR}/scripts/theme-from-tokens.mjs ../design-system/tokens.json .
```

- It prints `Missing font packages`: run the command it gives, then run it again.

Pass: it prints `Wrote src/theme.ts`.

### 8. Icons and logos

```bash
cp ${CLAUDE_SKILL_DIR}/assets/.svgrrc.json .
bun add -d --exact @svgr/cli@8.1.0
bun run icons
```

Pass: one `.tsx` per SVG in `src/components/icons/<Group>/`, each with a `viewBox`, and `src/components/icons/index.ts`.

### 9. The hello feature

```bash
cp -R ${CLAUDE_SKILL_DIR}/assets/skeleton/. .
echo ".wrangler/" >> .gitignore
bun add hono drizzle-orm@rc pg @tanstack/react-query zod @hono/zod-validator
bun add -d wrangler drizzle-kit@rc @types/pg @electric-sql/pglite vitest concurrently
npm pkg set scripts.api="wrangler dev --ip 0.0.0.0" \
  scripts.dev="concurrently -k -n api,app \"bun run api\" \"bun run start\"" \
  scripts.test="vitest run" \
  scripts.db:generate="drizzle-kit generate" \
  scripts.db:migrate="drizzle-kit migrate" \
  scripts.db:check="bash scripts/check-migrations.sh"
printf 'DATABASE_URL=\nEXPO_PUBLIC_SENTRY_DSN=\nSENTRY_ORG=\nSENTRY_PROJECT=\nSENTRY_AUTH_TOKEN=\n' > .env.local
git check-ignore -q .env.local && echo ignored
```

- `app.json`: add `"./plugins/release-localhost"` to `plugins`.
- `wrangler.jsonc`: set `name` to `<slug>-api`.
- `HelloScreen.tsx`: if `src/theme.ts` has no `colors.page`, `type.title`, `space["space-3"]` or `space["space-6"]`, use its page colour, its largest title, and its spacings nearest 12 and 24.

Pass: the last command prints `ignored`, and `src/app/index.tsx` renders `HelloScreen`.

### 10. Migrations

```bash
bun run db:generate --name=greetings
bun run db:generate --custom --name=first-greeting
echo "INSERT INTO greetings (text) VALUES ('Hello from the database');" > drizzle/*_first-greeting/migration.sql
```

Pass: `drizzle/` holds two folders, and the second `migration.sql` is the one `INSERT`.

### 11. Lint, format, git hooks and CI

```bash
bun add -d --exact oxlint@1.98.0 oxlint-tsgolint@7.0.2009 @njungching/oxlint-config
cp ${CLAUDE_SKILL_DIR}/assets/oxlint.config.mts ${CLAUDE_SKILL_DIR}/assets/bunfig.toml .
node -e 'const f="tsconfig.json",t=JSON.parse(require("fs").readFileSync(f));t.compilerOptions.noUncheckedIndexedAccess=true;t.include.push("**/*.mts","**/*.js","**/*.mjs");t.exclude=["node_modules","ios","android",".wrangler"];require("fs").writeFileSync(f,JSON.stringify(t,null,2)+"\n")'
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

- Never run `expo lint`: it sets up ESLint.

Pass: `bun fmt --check` prints `All ... files are formatted`, and `bunx lefthook install` prints `sync hooks:` with `pre-commit`, `commit-msg` and `pre-push`.

### 12. Check

```bash
bun run lint && bun check && bun fmt --check && bun run test && bun run db:check && bun run unused && bun run duplicates && bun audit --audit-level=high
betterleaks git --redact ..
```

Pass: each exits with 0, and:
- The tests print `8 passed`.
- knip prints nothing.
- jscpd prints `Found 0 clones.`
- betterleaks prints `no leaks found`.
- `bun audit` prints `No vulnerabilities found`.

### 13. Database

```bash
bun run connect database
```

- A `YOU:` line: show it to the user, wait until they say done, and run it again.
- Never read, print or `source` `.env.local` or `~/.config/nstack/credentials.env`.

Pass: it prints `Supabase: migrations applied`.

### 14. Build and prove it shows the row

Step 1 must have printed `OK:`. Build each of `<platforms>`, one at a time, with `run_in_background`:

```bash
bun run build:ios > /tmp/build-ios.log 2>&1
bun run build:android --device <serial> > /tmp/build-android.log 2>&1
```

Write `.maestro/hello.yaml`:

```yaml
appId: <app id>
---
- launchApp:
    clearState: true
- assertVisible: "Hello from the database"
```

Start `bun run api` with `run_in_background`, then:

```bash
bun run test:ios
. scripts/env.sh && adb -s <serial> reverse tcp:8787 tcp:8787
. scripts/env.sh && adb -s <serial> shell am force-stop <app id>
bun run test:android --device <serial>
```

Then stop `bun run api`.

- `<serial>` is the emulator serial from the `OK:` line, such as `emulator-5554`. Without it, Expo can take the user's phone.

Pass: each run prints `1/1 Flow Passed`.

### 15. Stop the devices

```bash
bash ${CLAUDE_SKILL_DIR}/scripts/stop-devices.sh
```

Pass: it prints `OK: stopped`.

### 16. Connect the services

Commit first: the run pushes. Run with `run_in_background`:

```bash
bun run connect
```

- After a failure, fix it and run it again. It skips what is done.
- A `YOU:` line about Sentry: go on, and put the line in the last message.

Pass: `Cloudflare: the Worker answers ... {"text":"Hello from the database"}` and `CI: passed`.

### 17. The job that keeps the phones on the newest build

```bash
cp ${CLAUDE_SKILL_DIR}/scripts/phone-sync.sh ${CLAUDE_SKILL_DIR}/scripts/phones.sh ${CLAUDE_SKILL_DIR}/assets/phone-sync.plist scripts/
echo "phone-sync.env" >> .gitignore
printf 'EXPO_PUBLIC_API_URL="%s"\n' "$(gh variable get EXPO_PUBLIC_API_URL)" > phone-sync.env
git check-ignore -q phone-sync.env && echo ignored
```

Commit, and `git push`. Then, with `run_in_background`:

```bash
bash scripts/phone-sync.sh && bash scripts/phone-sync.sh install
```

Pass: `installed runtime ...` for each paired phone, or `no paired phone`, and `OK: local.phone-sync.<repo> runs each hour`.

### 18. Last message

Only these two tables, filled in. A row of the first only when it applies.

```
| Check | Result |
|---|---|
| iOS | 1/1 Flow Passed on <simulator> |
| Android | 1/1 Flow Passed on <emulator> |
| Your phone | <each phone of step 17> |
| Not paired | <iPhone or Android>: [Pair a phone](#pair-a-phone) |
| Commit | <short hash> |
| Not in the skill | <each change you made that the skill does not state> |

| To | Do |
|---|---|
| Start work | `bun run ios` or `bun run android` once, then `bun run dev` |
| After a native package, `app.json` or a font changes | `bun run ios` or `bun run android` again |
| After a design system change | `bun run icons` |
| Send JavaScript to your phone | Push to `main`. It shows on the second start. |
| Add the other phone | Ask "add Android" or "add iPhone" |
| Once per GitHub account | Install Renovate at github.com/apps/renovate |
```

## Pair a phone

Once per phone. Only the user can do it. Show the steps of that phone.

iPhone:
1. Plug it in by cable, and tap Trust.
2. Turn on Settings → Privacy & Security → Developer Mode.
3. In Xcode → Settings → Apple Accounts, add your Apple ID.
4. Manage Certificates → + → Apple Development.
5. Unplug it. It stays reachable on the same Wi-Fi.
6. The first app from your Apple ID opens only after Settings → General → VPN & Device Management → your Apple ID → Trust.

Android:
1. Settings → Developer options → Wireless debugging → on, with "always allow on this network".
2. Pair using pairing code.
3. Run `adb pair <ip>:<port>` and give the code.

## Add a platform

`<platforms>` is the new platform only.
1. Step 1.
2. Step 14, with the flows that `.maestro/` holds now in place of `hello.yaml`. A flow that fails only on the new platform is a fault of the app: fix it.
3. Step 15.
4. From `app/`, with `run_in_background`: `bash scripts/phone-sync.sh && bash scripts/phone-sync.sh install`. Pass: as in step 17.
5. The last message of step 18, with the lines of the new platform only.

## Delete the app

From `app/`:
1. List what is there: `bun ${CLAUDE_SKILL_DIR}/scripts/teardown.mjs`.
2. Show the user the list, and ask them to confirm. Each delete is permanent.
3. `bun ${CLAUDE_SKILL_DIR}/scripts/teardown.mjs <slug>`.
4. Show the user each `YOU:` line.

- The script keeps the local folder. Delete it only when the user asks.

Pass: `OK: <slug> deleted`, or a `YOU:` line for each part that is left.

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
