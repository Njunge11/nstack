import { spawn, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { device, findSdk, stop } from "./e2e-tools"

// The emulator of the CI: `bun test/ci-emulator.ts start` and `bun test/ci-emulator.ts stop`.
// It has no window, its own AVD (`CI_AVD`) and its own port (the number in `E2E_DEVICE`).
// The developer can use a different emulator at the same time.
const avd = process.env.CI_AVD
if (avd === undefined || device === undefined) {
  stop("CI_AVD or E2E_DEVICE is not set. The `env` of the workflow sets the two. Outside a workflow, set them before the command: CI_AVD=ci E2E_DEVICE=emulator-5580")
}
const serial = device
const port = serial.replace("emulator-", "")
const pidFile = ".ci/emulator.pid"
const logFile = ".ci/emulator.log"
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// The process of the pid file is the emulator of the CI only when its command has the port of the CI.
const runs = (pid: number) => spawnSync("ps", ["-p", String(pid), "-o", "command="], { encoding: "utf8" }).stdout.includes(`-port ${port}`)

const stopEmulator = async () => {
  if (!existsSync(pidFile)) {
    console.log("No emulator of the CI runs.")
    return
  }
  const pid = Number(readFileSync(pidFile, "utf8"))
  // The emulator has its own process group: the signal stops each process of the emulator.
  for (const signal of ["SIGTERM", "SIGKILL"] as const) {
    const limit = Date.now() + 20_000
    try {
      if (runs(pid)) process.kill(-pid, signal)
    } catch {
      // The emulator ended before the signal.
    }
    while (runs(pid) && Date.now() < limit) await wait(500)
  }
  rmSync(pidFile)
  console.log(`The emulator of the CI is stopped: the process ${pid}.`)
}

const startEmulator = async () => {
  const sdk = findSdk()
  const emulator = join(sdk, "emulator", "emulator")
  const adb = join(sdk, "platform-tools", "adb")
  if (!spawnSync(emulator, ["-list-avds"], { encoding: "utf8" }).stdout.split("\n").includes(avd)) {
    stop(`This machine has no AVD with the name "${avd}". Make it one time: open the Device Manager of Android Studio, add a device, and give it the name "${avd}". Then run the job again.`)
  }
  // An emulator that an old job left is stopped first: one emulator of the CI at a time.
  await stopEmulator()
  mkdirSync(".ci", { recursive: true })
  const log = openSync(logFile, "w")
  const child = spawn(emulator, ["-avd", avd, "-no-window", "-port", port], { detached: true, stdio: ["ignore", log, log] })
  writeFileSync(pidFile, String(child.pid))
  child.unref()
  const limit = Date.now() + 600_000
  while (spawnSync(adb, ["-s", serial, "shell", "getprop", "sys.boot_completed"], { encoding: "utf8" }).stdout.trim() !== "1") {
    if (child.exitCode !== null) {
      stop(`The emulator ${serial} stopped at its start. Read ${logFile}, correct the cause, then run the job again.`)
    }
    if (Date.now() > limit) {
      await stopEmulator()
      stop(`The emulator ${serial} did not complete its start in 10 minutes. Read ${logFile}, correct the cause, then run the job again.`)
    }
    await wait(2000)
  }
  console.log(`The emulator ${serial} runs: the AVD ${avd}, no window, the process ${child.pid}.`)
}

const action = process.argv[2]
if (action === "start") {
  await startEmulator()
} else if (action === "stop") {
  await stopEmulator()
} else {
  stop("Give one action: `bun test/ci-emulator.ts start` or `bun test/ci-emulator.ts stop`.")
}
process.exit(0)
