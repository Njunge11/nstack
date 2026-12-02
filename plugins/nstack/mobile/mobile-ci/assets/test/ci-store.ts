import { spawnSync } from "node:child_process"
import { stop } from "./e2e-tools"

// The app of the deploy: `bun test/ci-store.ts`. For each platform, it asks Expo if the fingerprint has a build.
// A fingerprint with no build gets a store build. A fingerprint with a build gets an update.
// No file of the runner records a build: a runner loses its files.
const platforms = ["android", "ios"]
// A build with one of these statuses is no build. A build that is new, in the queue, in progress or finished is a build.
const noBuild = ["ERRORED", "CANCELED", "PENDING_CANCEL"]

const eas = (args: ReadonlyArray<string>, stdout: "pipe" | "inherit") => {
  const result = spawnSync("eas", args, { encoding: "utf8", stdio: ["ignore", stdout, "inherit"] })
  if (result.error !== undefined) {
    stop('The command "eas" is missing. The step `expo/expo-github-action` of the deploy workflow installs it: start the deploy workflow, not this script alone.')
  }
  if (result.status !== 0) {
    stop(`The command "eas ${args.join(" ")}" failed with exit ${result.status}. Read its message above, correct the cause, then start the deploy again.`)
  }
  return result.stdout
}

const commit = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).stdout.trim()

for (const platform of platforms) {
  const fingerprint = JSON.parse(eas(["fingerprint:generate", "--platform", platform, "--environment", "production", "--json", "--non-interactive"], "pipe")) as { hash: string }
  const builds = JSON.parse(eas(["build:list", "--platform", platform, "--fingerprint-hash", fingerprint.hash, "--build-profile", "production", "--limit", "50", "--json", "--non-interactive"], "pipe")) as ReadonlyArray<{ id: string; status: string }>
  const build = builds.find((candidate) => !noBuild.includes(candidate.status))
  if (build === undefined) {
    console.log(`${platform}: the fingerprint ${fingerprint.hash} has no build. The store build starts.`)
    eas(["build", "--platform", platform, "--profile", "production", "--non-interactive", "--no-wait"], "inherit")
  } else {
    console.log(`${platform}: the fingerprint ${fingerprint.hash} has the build ${build.id} (${build.status}). The update goes out.`)
    eas(["update", "--channel", "production", "--platform", platform, "--message", commit, "--environment", "production", "--non-interactive"], "inherit")
  }
}
