import { spawnSync } from "node:child_process"
import { existsSync, readdirSync, rmSync } from "node:fs"

// The task `flows` of the CI: `bun test/ci-flows.ts`. Each step starts only when the memory pressure is normal,
// and runs under the watch. The emulator of the CI is stopped at the end, also after a step that failed.
// The output of the last run of the flows: a job keeps only the output of its own run.
// A project with no flow has nothing to run: the task starts no emulator and no build.
const isFlow = (file: string) => file.endsWith(".yaml")
const hasFlow = (feature: string) => existsSync(`src/features/${feature}/e2e`) && readdirSync(`src/features/${feature}/e2e`).some(isFlow)
if (!existsSync("src/features") || !readdirSync("src/features").some(hasFlow)) {
  console.log("This project has no flow: no file matches src/features/*/e2e/*.yaml. The task flows starts no emulator and no build.")
  process.exit(0)
}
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
