import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import { homedir } from "node:os"
import { delimiter, join } from "node:path"

// `findTools` finds the Android SDK, Maestro and the emulator for the build and for a run. No person sets a variable.
// It returns the environment of a child process: `ANDROID_HOME`, and a `PATH` that has `adb`, `emulator` and `maestro`.
// A thing that is missing stops the script with exit 1 and one message. The message says what to do.
export function stop(message: string): never {
  console.error(message)
  process.exit(1)
}

// The options of the build and of a run. Each option is an environment variable that the CI sets.
// With no variable, the build and a run use the default.
//   E2E_DEVICE     the serial of the emulator, for example `emulator-5580`. The default is the first emulator that runs.
//   E2E_API_PORT   the port of the Worker of the run. The default is 8787.
//   E2E_DB_PORT    the port of the PGlite server of the run. The default is 5434.
export const device = process.env.E2E_DEVICE || undefined
export const apiPort = process.env.E2E_API_PORT || "8787"
export const databasePort = process.env.E2E_DB_PORT || "5434"

// The variables of the app of the flows. `EXPO_PUBLIC_E2E` lets the app read its session from the launch arguments,
// and call the Worker of the run. `10.0.2.2` is the address of this machine inside the Android emulator.
export const appEnv = { EXPO_PUBLIC_E2E: "1", EXPO_PUBLIC_API_URL: `http://10.0.2.2:${apiPort}` }

// The folder where Android Studio installs the SDK on this operating system.
const studioSdk = () => {
  if (process.platform === "darwin") return join(homedir(), "Library", "Android", "sdk")
  if (process.platform === "win32") return join(homedir(), "AppData", "Local", "Android", "Sdk")
  return join(homedir(), "Android", "Sdk")
}

const output = (command: string, ...args: ReadonlyArray<string>) => spawnSync(command, args, { encoding: "utf8" }).stdout ?? ""

// The folder of the Android SDK.
export const findSdk = (): string => {
  const sdk = process.env.ANDROID_HOME || studioSdk()
  if (!existsSync(join(sdk, "platform-tools"))) {
    stop(`The Android SDK is missing: the folder ${sdk} has no "platform-tools". Install Android Studio and start it one time: it installs the SDK. Then run this script again. If the SDK is in a different folder, set ANDROID_HOME to that folder.`)
  }
  return sdk
}

export const findTools = async (): Promise<NodeJS.ProcessEnv> => {
  const sdk = findSdk()

  const maestroBin = join(homedir(), ".maestro", "bin")
  const path = (process.env.PATH ?? "").split(delimiter)
  if (![...path, maestroBin].some((folder) => existsSync(join(folder, "maestro")))) {
    stop(`Maestro is missing: the PATH has no "maestro", and the folder ${maestroBin} has none. Install it with this command, then run this script again:\n  curl -fsSL "https://get.maestro.mobile.dev" | bash`)
  }

  const adb = join(sdk, "platform-tools", "adb")
  const emulator = join(sdk, "emulator", "emulator")
  const serials = [...output(adb, "devices").matchAll(/^(emulator-\d+)\t/gm)].map((match) => match[1])
  if (device !== undefined && !serials.includes(device)) {
    stop(`The emulator ${device} does not run: E2E_DEVICE names it, and "adb devices" does not list it. Start an emulator with the option "-port ${device.replace("emulator-", "")}", then run this script again.`)
  }
  const serial = device ?? serials[0]
  if (serial === undefined) {
    const avds = output(emulator, "-list-avds").split("\n").filter((line) => /^[\w.-]+$/.test(line))
    stop(avds.length === 0
      ? "No Android emulator runs, and this machine has no AVD. Make an AVD in the Device Manager of Android Studio and start it. Then run this script again."
      : `No Android emulator runs. Start one with a command of this list, then run this script again:\n${avds.map((avd) => `  "${emulator}" -avd ${avd}`).join("\n")}`)
  }

  // An emulator that starts is in the list before it can install an app.
  const limit = Date.now() + 180_000
  while (output(adb, "-s", serial, "shell", "getprop", "sys.boot_completed").trim() !== "1") {
    if (Date.now() > limit) stop(`The emulator ${serial} did not complete its start in 3 minutes. Stop it and start it again. Then run this script again.`)
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }

  return { ...process.env, ANDROID_HOME: sdk, PATH: [...path, join(sdk, "platform-tools"), join(sdk, "emulator"), maestroBin].join(delimiter) }
}
