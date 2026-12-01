import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import { homedir } from "node:os"
import { delimiter, join } from "node:path"

// `findTools` finds the Android SDK, Maestro and the emulator for the build and for a run. No person sets a variable.
// It returns the environment of a child process: `ANDROID_HOME`, and a `PATH` that has `adb`, `emulator` and `maestro`.
// A thing that is missing stops the script with exit 1 and one message. The message says what to do.
function stop(message: string): never {
  console.error(message)
  process.exit(1)
}

// The folder where Android Studio installs the SDK on this operating system.
const studioSdk = () => {
  if (process.platform === "darwin") return join(homedir(), "Library", "Android", "sdk")
  if (process.platform === "win32") return join(homedir(), "AppData", "Local", "Android", "Sdk")
  return join(homedir(), "Android", "Sdk")
}

const output = (command: string, ...args: ReadonlyArray<string>) => spawnSync(command, args, { encoding: "utf8" }).stdout ?? ""

export const findTools = async (): Promise<NodeJS.ProcessEnv> => {
  const sdk = process.env.ANDROID_HOME || studioSdk()
  if (!existsSync(join(sdk, "platform-tools"))) {
    stop(`The Android SDK is missing: the folder ${sdk} has no "platform-tools". Install Android Studio and start it one time: it installs the SDK. Then run this script again. If the SDK is in a different folder, set ANDROID_HOME to that folder.`)
  }

  const maestroBin = join(homedir(), ".maestro", "bin")
  const path = (process.env.PATH ?? "").split(delimiter)
  if (![...path, maestroBin].some((folder) => existsSync(join(folder, "maestro")))) {
    stop(`Maestro is missing: the PATH has no "maestro", and the folder ${maestroBin} has none. Install it with this command, then run this script again:\n  curl -fsSL "https://get.maestro.mobile.dev" | bash`)
  }

  const adb = join(sdk, "platform-tools", "adb")
  const emulator = join(sdk, "emulator", "emulator")
  const serial = /^(emulator-\d+)\t/m.exec(output(adb, "devices"))?.[1]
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
