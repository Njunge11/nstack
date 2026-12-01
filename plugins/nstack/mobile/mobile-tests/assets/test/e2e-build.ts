import { spawn } from "node:child_process"
import { findTools } from "./e2e-tools"

// The app of the flows: `bun test/e2e-build.ts`. It finds the Android SDK, Maestro and the emulator, makes a release build
// and installs it on the emulator.
// `EXPO_PUBLIC_E2E` lets the app read its session from the launch arguments, and call the Worker of the run.
// `10.0.2.2` is the address of this machine inside the Android emulator.
const tools = await findTools()
const build = spawn("bunx", ["expo", "run:android", "--variant", "release", "--no-bundler"], {
  stdio: "inherit",
  env: { ...tools, CI: "1", EXPO_PUBLIC_E2E: "1", EXPO_PUBLIC_API_URL: "http://10.0.2.2:8787" }
})
build.on("exit", (code) => process.exit(code ?? 1))
