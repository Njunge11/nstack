import { spawnSync } from "node:child_process"
import { rmSync } from "node:fs"

// The task `flows` of the CI: `bun test/ci-flows.ts`. Each step starts only when the memory pressure is normal,
// and runs under the watch. The emulator of the CI is stopped at the end, also after a step that failed.
// The output of the last run of the flows: a job keeps only the output of its own run.
rmSync(".e2e", { recursive: true, force: true })
const steps = [
  ["test/ci-emulator.ts", "start"],
  ["test/ci-app.ts"],
  ["test/e2e.ts"]
]
let status = 0
for (const step of steps) {
  status = spawnSync("bun", ["test/ci-memory.ts", "bun", ...step], { stdio: "inherit" }).status ?? 1
  if (status !== 0) break
}
spawnSync("bun", ["test/ci-emulator.ts", "stop"], { stdio: "inherit" })
process.exit(status)
