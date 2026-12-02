import { spawn, spawnSync } from "node:child_process"
import { apiPort, databasePort, device, findTools } from "./e2e-tools"
import startDatabase from "./pglite-server"

// One run of the flows: `bun test/e2e.ts`. It finds the Android SDK, Maestro and the emulator, starts the PGlite server
// and the Worker of the run, turns off the animations of the emulator, runs Maestro, and stops the two.
// With `E2E_DEVICE`, Maestro runs the flows on that emulator.
const tools = await findTools()
const api = `http://127.0.0.1:${apiPort}`
process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE = `postgres://postgres:postgres@127.0.0.1:${databasePort}/postgres`

const stopDatabase = await startDatabase()
const worker = spawn(
  "node_modules/.bin/wrangler",
  ["dev", "test/e2e-worker.ts", "--local", "--ip", "127.0.0.1", "--port", apiPort, "--var", "BETTER_AUTH_SECRET:a-secret-for-the-tests-only-0123456789", "--var", `BETTER_AUTH_URL:${api}`],
  { stdio: "inherit" }
)
console.log(`The Worker of the run has the process id ${worker.pid}.`)

// The emulator of a run has no animations: the Android page "Espresso setup instructions" tells this for a test device.
// With animations, Android keeps the screen of a stopped app for a moment. The clear of `launchApp` then starts a timer
// of 1 second, and its end kills the new launch of the app ("Destroy timeout of remove-task" in the device log).
const animations = (scale: 0 | 1) => {
  const put = ["window_animation_scale", "transition_animation_scale", "animator_duration_scale"].map((name) => `settings put global ${name} ${scale}`)
  return spawnSync("adb", [...(device === undefined ? [] : ["-s", device]), "shell", put.join(" && ")], { env: tools }).status === 0
}

const stop = async (status: number) => {
  animations(1)
  worker.kill()
  await stopDatabase()
  process.exit(status)
}

// The Worker is ready when the route of the user of a flow answers.
const answers = () => fetch(`${api}/e2e/users`, { method: "POST" }).then((response) => response.ok, () => false)
const limit = Date.now() + 60_000
while (!(await answers())) {
  if (worker.exitCode !== null || Date.now() > limit) {
    console.error("The Worker of the run did not start.")
    await stop(1)
  }
  await new Promise((resolve) => setTimeout(resolve, 250))
}

if (!animations(0)) {
  console.error('The animations of the emulator are not off: "adb shell settings put global" failed. When more than one emulator runs, set E2E_DEVICE to the serial of one emulator. Then run this script again.')
  await stop(1)
}

const flows = process.argv.slice(2)
const maestro = spawn(
  "maestro",
  [...(device === undefined ? [] : [`--device=${device}`]), "test", "--config", ".maestro/config.yaml", "-e", `API_URL=${api}`, ...(flows.length > 0 ? flows : ["src/features"])],
  { stdio: "inherit", env: tools }
)
const status = await new Promise<number>((resolve) => maestro.on("exit", (code) => resolve(code ?? 1)))
await stop(status)
