---
name: mobile-cross-platform-scaffold
description: Sets up a new cross-platform mobile app with Expo SDK 58, Expo Router and bun, Android first, built on the project's own design system (tokens.json, Google fonts, SVG logos and icons), with a development build, lint and a Maestro test that proves the app starts. Use when the user asks to scaffold, set up, start, create or bootstrap a mobile app, an Expo app, a React Native app or an Android app, even when they only name the app.
---

# Mobile cross-platform scaffold

Inputs, from the user's message or the repo: the app name, the Android package id (`com.<owner>.<app>`), and the design system folder, which holds `tokens.json` and its SVG files. The app goes in the `app/` folder of the repo.


## Steps

### 1. Set up the machine
```bash
bash ${CLAUDE_SKILL_DIR}/scripts/setup-android.sh
```
It installs what is missing (bun, JDK 17, the Android tools, an emulator, Maestro) and starts the emulator. It needs macOS and Homebrew.
Give the command a 30-minute timeout: on a new machine it downloads the emulator, about 2 GB.
The step worked when the last line starts with `OK:`, for example `OK: bun 1.4.5, JDK 17.0.10, … maestro 2.1.0`.

Each shell starts without the Android paths, so each Android or Maestro command below starts with `. ${CLAUDE_SKILL_DIR}/scripts/android-env.sh &&`.

### 2. Create the app
```bash
bunx create-expo-app@latest app --template default@sdk-58 --no-agents-md
cd app && echo n | bun run reset-project
```
The template has Expo Router, TypeScript, `expo-font` and `@expo/ui`. `reset-project` deletes the sample screens and leaves `src/app/index.tsx` and `src/app/_layout.tsx`.
Pass: `src/app/` holds those two files only.

### 3. Set the app config
In `app.json`: `name` is the app name, `slug` and `scheme` are the app name in kebab-case, and `android.package` is the package id. Remove the `web` block and the `ios.icon` line: the app is Android first.

### 4. Install
```bash
bunx expo install expo-dev-client react-native-svg
bunx expo install @expo-google-fonts/<family>   # one per family in tokens.json type.families, e.g. bricolage-grotesque
```
`bunx expo install` picks the version that fits SDK 58. Never `bun add` an Expo package.

### 5. Theme and fonts from the design system
```bash
node ${CLAUDE_SKILL_DIR}/scripts/theme-from-tokens.mjs <design system>/tokens.json .
```
It writes `src/theme.ts` (`colors`, `space`, `radius`, `shadow`, `type`) and puts each font file in the `expo-font` plugin of `app.json`, which embeds the fonts in the build. A screen takes each value from `src/theme.ts`: never a raw colour or size.
```tsx
import { colors, type } from "@/theme"
<Text style={[type.body, { color: colors.navy }]}>Logged it.</Text>
```
Pass: the script prints `Wrote src/theme.ts`. If it prints `Missing font packages`, run the command it gives, then run it again.

### 6. Icons and logos
```bash
bunx @svgr/cli --native --typescript --out-dir src/components/icons <design system>/assets
```
Each SVG becomes a component in `src/components/icons/`. Keep the `viewBox`: Android needs it to scale.
Pass: one `.tsx` per SVG, and `src/components/icons/index.ts`.

### 7. First screen
`src/app/index.tsx` shows the app name in `type.title` on `colors.page`. The Maestro test in step 9 looks for that text.

### 8. Lint and types
```bash
bun run lint
bunx tsc --noEmit
```
The first `bun run lint` sets up ESLint with `eslint-config-expo`.
Pass: both exit with 0.

### 9. Build and prove it starts
```bash
. ${CLAUDE_SKILL_DIR}/scripts/android-env.sh && bunx expo run:android --variant release
```
Write `.maestro/app-starts.yaml`:
```yaml
appId: <android package id>
---
- launchApp:
    clearState: true
- assertVisible: "<app name>"
```
```bash
. ${CLAUDE_SKILL_DIR}/scripts/android-env.sh && maestro test .maestro/
```
Pass: Maestro prints `1/1 Flow Passed`. A flow finds an element by its text first; `testID` only for an element with no text.

For daily work: `bunx expo run:android` once (the debug build with the dev client), then `bunx expo start`. Build again only after a native package, `app.json` or a font changes.

### 10. Commit
```bash
git add -A && git commit -m "feat(app): scaffold the Expo app"
```

## Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| `SDK location not found` | The command ran without `android-env.sh` | Start the command with `. ${CLAUDE_SKILL_DIR}/scripts/android-env.sh &&` |
| `Unsupported class file major version` | The build used a JDK other than 17 | Same: `android-env.sh` sets `JAVA_HOME` to JDK 17 |
| `No connected devices` | The emulator stopped | Run step 1 again |
| Text shows in the system font | The font changed after the last build | Build again (step 9) |
| `Element not found` in Maestro | The text differs, or the app shows the dev menu | Use the release build; match the exact text |
