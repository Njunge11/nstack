import { spawnSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import { createProjectHashAsync } from "expo/fingerprint"
import { appEnv, device, findSdk, findTools, stop } from "./e2e-tools"

// The app of the flows in the CI. The native build is made one time for each fingerprint.
//   bun test/ci-app.ts               the build of the fingerprint is repacked and installed. With no such build: a native build
//   bun test/ci-app.ts fingerprint   prints the fingerprint
//   bun test/ci-app.ts save          keeps the last native build as the build of the fingerprint
//   bun test/ci-app.ts repack        repacks the build of the fingerprint with the JavaScript of the project. No emulator, no Gradle
//   bun test/ci-app.ts install       installs the repacked build on the emulator of the CI
// The fingerprint and the repack read the app config with the variables of the build of the flows.
Object.assign(process.env, appEnv)
const fingerprint = await createProjectHashAsync(process.cwd(), { silent: true })

const folder = ".ci/app"
const build = join(folder, `${fingerprint}.apk`)
const keystore = join(folder, "debug.keystore")
const repacked = join(folder, "repacked.apk")
const nativeBuild = "android/app/build/outputs/apk/release/app-release.apk"

const run = (command: string, args: ReadonlyArray<string>, env: NodeJS.ProcessEnv) => {
  const status = spawnSync(command, args, { stdio: "inherit", env }).status
  if (status !== 0) process.exit(status ?? 1)
}

// The build folder keeps one build: the build of the fingerprint, and the keystore that signed it.
const save = () => {
  if (!existsSync(nativeBuild)) {
    stop(`The native build is missing: ${nativeBuild}. Make it with this command, then run this script again:\n  bun test/e2e-build.ts`)
  }
  mkdirSync(folder, { recursive: true })
  for (const file of readdirSync(folder)) rmSync(join(folder, file))
  copyFileSync(nativeBuild, build)
  copyFileSync("android/app/debug.keystore", keystore)
  console.log(`The build of the fingerprint ${fingerprint} is ${build}.`)
}

const repack = () => {
  if (!existsSync(build)) {
    stop(`The fingerprint ${fingerprint} has no build in ${folder}. Make the build and keep it with these commands, then run this script again:\n  bun test/e2e-build.ts\n  bun test/ci-app.ts save`)
  }
  // The newest build tools of the Android SDK align and sign the repacked build.
  const buildTools = join(findSdk(), "build-tools")
  const versions = existsSync(buildTools) ? readdirSync(buildTools).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : []
  if (versions.length === 0) {
    stop(`The build tools of the Android SDK are missing: the folder ${buildTools} has no version. Install "Android SDK Build-Tools" in the SDK Manager of Android Studio, then run this script again.`)
  }
  run("bunx", ["@expo/repack-app", "--platform", "android", "--source-app", build, "--output", repacked, "--ks", keystore, "--ks-key-alias", "androiddebugkey", "--android-build-tools-dir", join(buildTools, versions[versions.length - 1])], process.env)
  console.log(`The repacked build is ${repacked}.`)
}

const install = async () => {
  if (device === undefined) {
    stop("E2E_DEVICE is not set. The `env` of the workflow sets it. Outside a workflow, set it before the command: E2E_DEVICE=emulator-5580")
  }
  const serial = device
  run("adb", ["-s", serial, "install", "-r", repacked], await findTools())
}

const action = process.argv[2]
if (action === "fingerprint") {
  console.log(fingerprint)
} else if (action === "save") {
  save()
} else if (action === "repack") {
  repack()
} else if (action === "install") {
  await install()
} else if (existsSync(build)) {
  console.log(`The fingerprint ${fingerprint} has a build: only the JavaScript is new.`)
  repack()
  await install()
} else {
  console.log(`The fingerprint ${fingerprint} has no build: the native build starts.`)
  // The folder `android/` of an old fingerprint has the old native settings. The build makes a new folder.
  if (spawnSync("git", ["check-ignore", "-q", "android"]).status === 0) rmSync("android", { recursive: true, force: true })
  run("bun", ["test/e2e-build.ts"], process.env)
  save()
}
