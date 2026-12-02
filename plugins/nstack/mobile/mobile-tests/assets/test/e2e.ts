import { spawn } from "node:child_process"
import { apiPort, databasePort, device, findTools } from "./e2e-tools"
import startDatabase from "./pglite-server"

// One run of the flows: `bun test/e2e.ts`. It finds the Android SDK, Maestro and the emulator, starts the PGlite server
// and the Worker of the run, runs Maestro, and stops the two. With `E2E_DEVICE`, Maestro runs the flows on that emulator.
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

const stop = async (status: number) => {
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

const flows = process.argv.slice(2)
const maestro = spawn(
  "maestro",
  [...(device === undefined ? [] : [`--device=${device}`]), "test", "--config", ".maestro/config.yaml", "-e", `API_URL=${api}`, ...(flows.length > 0 ? flows : ["src/features"])],
  { stdio: "inherit", env: tools }
)
const status = await new Promise<number>((resolve) => maestro.on("exit", (code) => resolve(code ?? 1)))
await stop(status)
