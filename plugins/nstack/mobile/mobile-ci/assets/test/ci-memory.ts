import { spawn, spawnSync } from "node:child_process"

// The memory rules of a job on the Mac.
//   bun test/ci-memory.ts                  the gate: it exits with 0 as soon as the memory pressure of the Mac is normal.
//                                          It reads the pressure each 5 seconds. After 3 minutes with no normal value, it exits with 1
//   bun test/ci-memory.ts <command> ...    the gate, then the watch: it runs the command, and it stops the command and
//                                          the emulator of the CI when the memory pressure becomes critical
// A machine that is not a Mac has no memory pressure to read: the gate passes, and the watch only runs the command.
const normal = 1
const critical = 4
const interval = 5000
const gateLimit = 180_000

// The memory pressure of the Mac: 1 is normal, 2 is a warning, 4 is critical.
const pressure = () =>
  process.platform === "darwin"
    ? Number(spawnSync("sysctl", ["-n", "kern.memorystatus_vm_pressure_level"], { encoding: "utf8" }).stdout)
    : normal

// On a Mac in use, the memory pressure is 2 for a short time, some times in one hour: the gate waits for a normal value.
const start = Date.now()
let level = pressure()
while (level !== normal) {
  if (Date.now() - start >= gateLimit) {
    console.error(`The memory pressure of this Mac is ${level}, and only 1 is normal. The gate waited 3 minutes for a normal value. The job starts no build and no emulator. Close the apps that use the most memory, then run the job again.`)
    process.exit(1)
  }
  await new Promise((resolve) => setTimeout(resolve, interval))
  level = pressure()
}

const [command, ...args] = process.argv.slice(2)
if (command === undefined) {
  console.log("The memory pressure is normal.")
  process.exit(0)
}

// The command gets its own process group: one signal stops the command and each process that it started.
const child = spawn(command, args, { stdio: "inherit", detached: true })
const stopChild = () => {
  try {
    process.kill(-(child.pid as number), "SIGKILL")
  } catch {
    // The command ended before the signal.
  }
}
const watch = setInterval(() => {
  const now = pressure()
  if (now >= critical) {
    clearInterval(watch)
    console.error(`The memory pressure of this Mac is critical (${now}). The watch stops "${[command, ...args].join(" ")}" and the emulator of the CI. Close the apps that use the most memory, then run the job again.`)
    stopChild()
    spawnSync("bun", ["test/ci-emulator.ts", "stop"], { stdio: "inherit" })
    process.exit(1)
  }
}, interval)
// A stop of the job stops the command too.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    stopChild()
    process.exit(1)
  })
}
child.on("exit", (code) => process.exit(code ?? 1))
