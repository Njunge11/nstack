---
name: mobile-cross-platform-scaffold
description: Sets up a new cross-platform mobile app with Expo SDK 58, Expo Router and bun, for iOS and Android, built on the project's own design system (tokens.json, Google fonts, SVG logos and icons), with development builds, lint and a Maestro test that proves the app starts on both. Use when the user asks to scaffold, set up, start, create or bootstrap a mobile app, an Expo app, a React Native app, an iOS app or an Android app, even when they only name the app.
---

# Mobile cross-platform scaffold

Inputs, from the user's message: the app name, the app id (`com.<owner>.<app>`), which is both the Android package and the iOS bundle id, the claude.ai link of the design system, and the link of the screen designs. The app goes in the `app/` folder of the repo.


## Steps

### 1. Set up the machine
```bash
bash ${CLAUDE_SKILL_DIR}/scripts/setup.sh
```
It installs what is missing for iOS and Android, then starts an iOS simulator and an Android emulator. Give it a 30-minute timeout: a new machine downloads about 10 GB.
Read the last lines the script prints:
- `OK: ...`: the machine is ready. Go to step 2.
- `YOU: ...`: a step that only the user can do, such as installing Xcode (it needs their Apple ID). Show the user that line, wait until they say it is done, then run the script again.
- Anything else: the script failed. Read the error and fix it before step 2.

### 2. Create the app
```bash
bunx create-expo-app@latest app --template default@sdk-58 --no-agents-md
cd app && echo n | bun run reset-project
```
The template has Expo Router, TypeScript, `expo-font` and `@expo/ui`. `reset-project` deletes the sample screens and leaves `src/app/index.tsx` and `src/app/_layout.tsx`.
Pass: `src/app/` holds those two files only.

### 3. Commands
A new shell has no Android or Java paths, so each command loads them from `scripts/env.sh`:
```bash
mkdir -p scripts && cp ${CLAUDE_SKILL_DIR}/scripts/env.sh scripts/env.sh
npm pkg set scripts.ios=". ./scripts/env.sh && expo run:ios" \
  scripts.android=". ./scripts/env.sh && expo run:android" \
  scripts.build:ios=". ./scripts/env.sh && expo run:ios --configuration Release" \
  scripts.build:android=". ./scripts/env.sh && expo run:android --variant release" \
  scripts.test:ios=". ./scripts/env.sh && maestro test --platform ios .maestro/" \
  scripts.test:android=". ./scripts/env.sh && maestro test --platform android .maestro/"
```
From here on, build and test only with `bun run <script>`, so the user and the agent run the same commands.

### 4. Download the design system and the designs
With the claude.ai artifact tools, on the design system link:
- `read_file` `project/tokens.json`, and save it as `design-system/tokens.json` at the repo root.
- `read_file` `project/design-system.json`. For each file in `assetGroups.<Group>.files`, `read_asset` its `blob` id and save it as `design-system/assets/<Group>/<name>`.

On the designs link: `list_files`, then `read_file` `project/canvas.json` and each `project/*.dc.html`, and save them in `designs/`.

Pass: `design-system/tokens.json`, one file per asset record, and one `designs/*.dc.html` per board of `canvas.json`.

### 5. Set the app config
In `app.json`: `name` is the app name, `slug` and `scheme` are the app name in kebab-case, `android.package` and `ios.bundleIdentifier` are the app id. Remove the `web` block: the app is for phones.

### 6. Install
```bash
bunx expo install expo-dev-client react-native-svg
bunx expo install @expo-google-fonts/<family>   # one per family in tokens.json type.families, e.g. bricolage-grotesque
```
`bunx expo install` picks the version that fits SDK 58. Never `bun add` an Expo package.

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
bunx @svgr/cli --native --typescript --out-dir src/components/icons ../design-system/assets
```
Each SVG becomes a component in `src/components/icons/`. Keep the `viewBox`: Android needs it to scale.
Pass: one `.tsx` per SVG, and `src/components/icons/index.ts`.

### 9. First screen
`src/app/index.tsx` shows the app name in `type.title` on `colors.page`. The Maestro test in step 11 looks for that text.

### 10. Lint and types
```bash
bun run lint
bunx tsc --noEmit
```
The first `bun run lint` sets up ESLint with `eslint-config-expo`.
Pass: both exit with 0.

### 11. Build and prove it starts
```bash
bun run build:android
bun run build:ios
```
Write `.maestro/app-starts.yaml`. The app id is the same on both, so one flow tests both:
```yaml
appId: <app id>
---
- launchApp:
    clearState: true
- assertVisible: "<app name>"
```
```bash
bun run test:android
bun run test:ios
```
Pass: each run prints `1/1 Flow Passed`. A flow finds an element by its text first; `testID` only for an element with no text.

For daily work: `bun run ios` or `bun run android` once (the debug build with the dev client), then `bun run start`. Build again only after a native package, `app.json` or a font changes.

### 12. Commit
```bash
git add -A && git commit -m "feat(app): scaffold the Expo app"
```

## Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| `SDK location not found` | The build ran without `scripts/env.sh` | Build with `bun run`, not `bunx expo` |
| `Unsupported class file major version` | The build used a JDK other than 17 | Same: `scripts/env.sh` sets `JAVA_HOME` to JDK 17 |
| `No connected devices` | The emulator or the simulator stopped | Run step 1 again |
| `xcodebuild requires Xcode` or `pod: command not found` | The iOS setup is not done | Run step 1; do its `YOU:` line |
| Text shows in the system font | The font changed after the last build | Build again (step 11) |
| `Element not found` in Maestro | The text differs, or the app shows the dev menu | Use the release build; match the exact text |
