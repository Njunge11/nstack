import { spawn } from "node:child_process"
import { appEnv, device, findTools } from "./e2e-tools"

// The app of the flows: `bun test/e2e-build.ts`. It finds the Android SDK, Maestro and the emulator, makes a release build
// and installs it on the emulator. With `E2E_DEVICE`, it installs the build on that emulator.
const tools = await findTools()
const build = spawn("bunx", ["expo", "run:android", "--variant", "release", "--no-bundler", ...(device === undefined ? [] : ["--device", device])], {
  stdio: "inherit",
  env: { ...tools, CI: "1", ...appEnv }
})
build.on("exit", (code) => process.exit(code ?? 1))
