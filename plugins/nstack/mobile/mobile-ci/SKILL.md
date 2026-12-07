---
name: mobile-ci
description: How the CI of an Expo app with a Cloudflare Worker backend is written with GitHub Actions, Turborepo and Bun. The only way. It gives the two workflows (the CI of a push and the deploy), the setup step, the selection of the tasks that a push changed, the caches, the native build that is made one time for each fingerprint and repacked for a change of JavaScript, the two runners (a GitHub machine and a self-hosted runner on a Mac) and the switch between them, the emulator of the CI, the memory rules of a job on the Mac, the deploy of the Worker and of the app, and the git hooks of a commit and of a push. Use it before a workflow, a CI job, a GitHub Action, a git hook, a self-hosted runner, the turbo config, a build cache or a deploy of such an app is written, changed or reviewed - and when the developer says that the CI is slow, that the GitHub credits are finished, that the Mac hangs during a CI run, or asks to deploy the Worker, to make a store build or to send an update of the app.
---

# CI
The CI runs on the machines of GitHub. When the credits are finished, it runs on the Mac. A job on the Mac never makes the Mac hang.

The flows, `bun test/e2e-build.ts` and `bun test/e2e.ts` are in the skill `mobile-tests`. The migrations are in the skill `mobile-backend`.

## The shared files, before other work
A **shared file** is a file that each project needs one time. Each shared file is a complete file in the `assets/` folder of this skill, at its path in the project. Never write a shared file by hand. Never change a shared file.
```
turbo.json                                      the tasks and their inputs
.github/workflows/ci.yml                        the CI: the job of a push
.github/workflows/deploy.yml                    the deploy
.github/actions/setup/action.yml                the setup step
.github/runner/actions.runner.plist.template    the service file of the runner of the Mac
test/ci-flows.ts                                the task `flows`
test/ci-app.ts                                  the fingerprint, the native build and the repack
test/ci-emulator.ts                             the start and the stop of the emulator of the CI
test/ci-memory.ts                               the gate and the watch
test/ci-store.ts                                the deploy of the app: a store build or an update
lefthook.yml                                    the hooks
commitlint.config.js                            the rules of the message of a commit
```
First, run the copy command of the skill `mobile-tests` in the root of the project: this skill uses the newest `test/e2e-tools.ts`, `test/e2e-build.ts` and `test/e2e.ts`. Then do these steps in the root of the project, before other work.
1. Copy each shared file. The command copies each shared file over an old version of the project.
2. Install the packages of the shared files. The install script of `lefthook` installs the hooks.
3. Give `package.json` the four tasks and the `packageManager` field. Without that field, `turbo` stops.
4. Add the two cache folders to `.gitignore`.
5. Select the runner of the repository. A repository with no `CI_RUNNER` starts no job. The command sets `CI_RUNNER` only when the repository has none: it never changes the runner that the developer selected. In a folder with no GitHub repository, the command fails and sets nothing: give the developer the command `gh variable set CI_RUNNER --body ubuntu-latest` in your report.
```sh
rsync -rc "${CLAUDE_SKILL_DIR}/assets/" .
bun add -d turbo @expo/repack-app lefthook @commitlint/cli @commitlint/config-conventional
bun pm pkg set scripts.typecheck="bunx tsc --noEmit" scripts.lint="bunx expo lint" scripts.test="bunx vitest run" scripts.flows="bun test/ci-flows.ts" packageManager="bun@$(bun --version)"
grep -q '^\.turbo/' .gitignore || printf '.turbo/\n.ci/\n' >> .gitignore
names="$(gh variable list --json name --jq '.[].name')" && { echo "$names" | grep -qx CI_RUNNER || gh variable set CI_RUNNER --body ubuntu-latest; }
```

## Words
- **Job**: one start of a workflow. Each workflow has one job.
- **Task**: a script of `package.json` that `turbo.json` names. The four tasks are `typecheck`, `lint`, `test` and `flows`.
- **Tasks of the app**: `typecheck`, `lint` and `flows`. **Tasks of the Worker**: `typecheck`, `lint` and `test`.
- **GitHub machine**: a runner that GitHub gives for one job: `ubuntu-latest`. It starts empty.
- **The Mac**: the Mac of the developer. Each repository has its own self-hosted runner on it. The folder of the runner of a repository is `~/actions-runner-<name of the repository>`.
- **Setup step**: `.github/actions/setup/action.yml`. It is the second step of each job.
- **Native build**: the release build of the app that Gradle makes: `bun test/e2e-build.ts`.
- **Store build**: the build of the app for the stores. Expo Build makes it.
- **Fingerprint**: the hash of each thing that changes the native build: `bun test/ci-app.ts fingerprint`.
- **Repack**: a new `.apk` from an old native build and the JavaScript of the commit. Gradle does not run.
- **Emulator of the CI**: the Android emulator of a job: the AVD `ci`, the serial `emulator-5580`, no window.
- **Memory pressure**: the value of `sysctl -n kern.memorystatus_vm_pressure_level` on the Mac. 1 is normal, 2 is a warning, 4 is critical.
- **Gate**: `bun test/ci-memory.ts`. It reads the memory pressure each 5 seconds, and exits with 0 as soon as the value is normal. After 3 minutes with no normal value, it exits with 1.
- **Watch**: `bun test/ci-memory.ts <command>`. It runs the command, and stops it when the memory pressure becomes critical.
- **Hook**: a command that git runs at a commit or at a push. `lefthook.yml` has each hook.
- **The check**: the three commands `actionlint`, `bunx tsc --noEmit` and `bunx expo lint`.

## The check
The work is done only when each of the three commands exits with 0. Run the check before you say that the work is done. `actionlint` reads each file of `.github/workflows/`. When `actionlint` is missing, install it with `brew install actionlint`.
- Code that was in the project before the task and that fails the check is corrected in the same change. Never ask if you must correct it. Never end the work with a failed check.

## 1. What runs, and when
- A push runs only the tasks of what it changed: `turbo run` with `--affected`. The checkout gets the full history (`fetch-depth: 0`, with no file contents: `filter: blob:none`). With one commit only, each task runs on each push.
```yaml
# .github/workflows/ci.yml
on:
  push:
# ...
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
          filter: blob:none
          clean: false
      - uses: ./.github/actions/setup
      - run: bunx turbo run typecheck lint test flows --affected
```
- The selection is by the `inputs` of each task: `affectedUsingTaskInputs`. The inputs are folders: `ui/` for the app, `api/` and `db/` for the Worker. A commit that changes only a file of `ui/` runs the tasks of the app. A commit that changes only a file of `api/` or `db/` runs the tasks of the Worker. A commit that changes only a document runs no task. A change of `package.json`, of `bun.lock` or of `turbo.json` runs each task.
```json
// turbo.json
  "futureFlags": { "affectedUsingTaskInputs": true },
// ...
  "tasks": {
    "typecheck": {
      "inputs": ["src/**/*.ts", "src/**/*.tsx", "test/**/*.ts", "*.ts", "*.mts", "tsconfig.json"]
    },
// ...
    "test": {
      "inputs": [
        "src/features/*/api/**",
        "src/features/*/db/**",
        "src/chat/api/**",
        "src/chat/db/**",
        "src/db/**",
        "src/server/**",
// ...
    "flows": {
      "inputs": [
        "src/features/*/ui/**",
        "src/features/*/e2e/**",
        "src/chat/ui/**",
        "src/app/**",
        "src/components/**",
        "src/api/**",
```
Each task is a script of `package.json`. `typecheck`, `lint` and `test` are the commands of the check of the skills `mobile-ui`, `mobile-backend`, `mobile-agent` and `mobile-tests`. `flows` is the one task that starts the emulator of the CI.
```json
// package.json
    "lint": "bunx expo lint",
    "typecheck": "bunx tsc --noEmit",
    "test": "bunx vitest run",
    "flows": "bun test/ci-flows.ts"
```
- On a GitHub machine, a task with no change comes from the cache: the setup step gives `.turbo` to `actions/cache`.
```yaml
# .github/actions/setup/action.yml
    - if: runner.environment == 'github-hosted'
      uses: actions/cache@v4
      with:
        path: .turbo
        key: ${{ runner.os }}-turbo-${{ github.sha }}
        restore-keys: |
          ${{ runner.os }}-turbo-
```
- On the Mac, the folder of the runner keeps the caches between jobs: the checkout has `clean: false`. `.turbo`, `.ci` and `node_modules` stay in the folder. The task `flows` removes `.e2e`, the output of the last run of the flows, at its start.
```yaml
# ❌ the default: the checkout removes each file that git ignores, and each job starts with no cache
      - uses: actions/checkout@v7
# ✅ .github/workflows/ci.yml
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
          filter: blob:none
          clean: false
```
- The native build is made one time for each fingerprint. A push that changes only JavaScript has the fingerprint of an old native build: `bun test/ci-app.ts` repacks that build and installs the result. No Gradle runs. A push that changes a native setting or a native package has a new fingerprint: the native build runs, and `save` keeps it.
```ts
// test/ci-app.ts
  run("bunx", ["@expo/repack-app", "--platform", "android", "--source-app", build, "--output", repacked, "--ks", keystore, "--ks-key-alias", "androiddebugkey", "--android-build-tools-dir", join(buildTools, versions[versions.length - 1])], process.env)
// ...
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
```
- The fingerprint is the cache key of the build. The build of a fingerprint is `.ci/app/<fingerprint>.apk`. On a GitHub machine, the setup step gives `.ci/app` to `actions/cache` with the fingerprint in the key. The fingerprint is made with the variables of the build of the flows: `appEnv` of `test/e2e-tools.ts`.
```ts
// test/ci-app.ts
Object.assign(process.env, appEnv)
const fingerprint = await createProjectHashAsync(process.cwd(), { silent: true })

const folder = ".ci/app"
const build = join(folder, `${fingerprint}.apk`)
```
```yaml
# .github/actions/setup/action.yml
    - id: fingerprint
      shell: bash
      run: echo "hash=$(bun test/ci-app.ts fingerprint)" >> "$GITHUB_OUTPUT"
    - if: runner.environment == 'github-hosted'
      uses: actions/cache@v4
      with:
        path: .ci/app
        key: ${{ runner.os }}-app-${{ steps.fingerprint.outputs.hash }}
```
- The deploy workflow runs each task with no `--affected`, then it deploys. A task with no change comes from the cache. The developer starts the deploy: its event is `workflow_dispatch`.
```yaml
# .github/workflows/deploy.yml
on:
  workflow_dispatch:
# ...
      - run: bunx turbo run typecheck lint test flows
```
- Bun installs the packages and runs the scripts. No workflow has `npm`, `npx`, `yarn` or `pnpm`.
```yaml
# .github/actions/setup/action.yml
    - uses: oven-sh/setup-bun@v2
    - shell: bash
      run: bun install
```
- Pushes that wait become one job of the newest commit. A job that started always ends: `cancel-in-progress: false`.
```yaml
# ❌ a push stops the job of the push before it: the emulator and the build of that job stop in the middle
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
# ✅ .github/workflows/ci.yml
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: false
```

## 2. The two runners
- One repository variable selects the runner: `CI_RUNNER`. Its value is `ubuntu-latest` or `self-hosted`.
```yaml
# ❌ the runner is in the file: a change of runner is a commit
    runs-on: ubuntu-latest
# ✅ .github/workflows/ci.yml
    runs-on: ${{ vars.CI_RUNNER }}
```
- The switch is one command and no commit. The next job runs on the new runner.
```sh
gh variable set CI_RUNNER --body self-hosted      # the credits are finished: the Mac
gh variable set CI_RUNNER --body ubuntu-latest    # back to a GitHub machine
```
- The steps are the same on the two runners. The setup step reads `runner.environment` and does the differences. A workflow file has no `if` with `runner.environment`, and no step for one runner only.
```yaml
# .github/workflows/ci.yml: each step of the job
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
          filter: blob:none
          clean: false
      - uses: ./.github/actions/setup
      - run: bunx turbo run typecheck lint test flows --affected
      - if: ${{ always() }}
        run: bun test/ci-emulator.ts stop
```
- On a GitHub machine, the job permits KVM and then starts the emulator of the CI. The setup step permits KVM, installs Maestro and makes the AVD `ci`. The task `flows` starts the emulator after it.
```yaml
# .github/actions/setup/action.yml
    - if: runner.environment == 'github-hosted'
      shell: bash
      run: |
        echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules
        sudo udevadm control --reload-rules
        sudo udevadm trigger --name-match=kvm
# ...
        "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --install "emulator" "system-images;android-34;google_apis;x86_64"
        echo no | "$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager" create avd -n "$CI_AVD" -k "system-images;android-34;google_apis;x86_64"
```
- The emulator of the CI has no window and its own port: `-no-window` and `-port`. The port is the number in `E2E_DEVICE`. `bun test/ci-emulator.ts start` starts it and waits until Android completes its start.
```ts
// ❌ a window on the screen of the developer, and the first free port: the serial is not fixed
spawn(emulator, ["-avd", avd])
// ✅ test/ci-emulator.ts
  const child = spawn(emulator, ["-avd", avd, "-no-window", "-port", port], { detached: true, stdio: ["ignore", log, log] })
```
- Maestro runs the flows on the emulator of the CI: `bun test/e2e.ts` gives Maestro `--device` with the value of `E2E_DEVICE`. `bun test/e2e-build.ts` gives the same value to `expo run:android`. Never call `maestro` in a workflow.
```ts
// test/e2e.ts
  [...(device === undefined ? [] : [`--device=${device}`]), "test", "--config", ".maestro/config.yaml", "-e", `API_URL=${api}`, ...(flows.length > 0 ? flows : ["src/features"])],
```
- The runner of the Mac is a launchd service: `./svc.sh install` makes it from `bin/actions.runner.plist.template`, and `./svc.sh start` starts it. The developer adds the runner to the repository first, in the folder `~/actions-runner-<name of the repository>`. Then the developer runs these commands one time in the root of the project. The commands take the name of the repository from git.
```sh
runner=~/actions-runner-$(basename -s .git "$(git remote get-url origin)")
cp .github/runner/actions.runner.plist.template "$runner/bin/actions.runner.plist.template"
cd "$runner" && ./svc.sh install && ./svc.sh start
```
- The `ProcessType` of that service is `Standard`, not `Interactive`. With `Interactive`, a job has no limit, as an app. With `Standard`, macOS limits the processor time and the disk speed of a job. For a service that is installed with `Interactive`: `./svc.sh stop`, `./svc.sh uninstall`, then the two commands above.
```xml
<!-- ❌ the template that comes with the runner -->
    <key>ProcessType</key>
    <string>Interactive</string>
<!-- ✅ .github/runner/actions.runner.plist.template -->
    <key>ProcessType</key>
    <string>Standard</string>
```
```sh
plutil -extract ProcessType raw "$(cat ~/actions-runner-$(basename -s .git "$(git remote get-url origin)")/.service)"    # prints Standard
```
- On the Mac: one runner, one job at a time, one emulator. A runner runs one job at a time, so a repository gets one runner only. A workflow has one job: no second job, no `matrix`. Turbo runs one task at a time: `"concurrency": "1"`. The start of the emulator of the CI stops an emulator that an old job left.
```json
// turbo.json
  "concurrency": "1",
```
```ts
// test/ci-emulator.ts
  // An emulator that an old job left is stopped first: one emulator of the CI at a time.
  await stopEmulator()
```
- On the Mac, a build of the CI uses no Gradle daemon. A daemon keeps its memory after the build. The setup step sets `GRADLE_OPTS` for each later step of the job.
```yaml
# .github/actions/setup/action.yml
    - if: runner.environment == 'self-hosted'
      shell: bash
      run: echo "GRADLE_OPTS=-Dorg.gradle.daemon=false" >> "$GITHUB_ENV"
```
- A job stops its emulator at its end, also after a step that failed: the last step has `if: ${{ always() }}`. With no emulator, the step exits with 0.
```yaml
# ❌ a task fails, the job ends, and the emulator keeps its memory
      - run: bun test/ci-emulator.ts stop
# ✅ .github/workflows/ci.yml
      - if: ${{ always() }}
        run: bun test/ci-emulator.ts stop
```
- On the Mac, a job starts its build and its emulator only when the memory pressure is normal: the gate. On a Mac in use, the memory pressure is 2 for a short time, some times in one hour: the gate waits a maximum of 3 minutes for a normal value. A watch stops the build and the emulator when the memory pressure becomes critical. The `Standard` service gives back processor time. It gives back no memory: an emulator, a Gradle build and the work of the developer together filled the memory of a 16 GB Mac, and the Mac restarted. `test/ci-flows.ts` runs each step of the task `flows` through the gate and under the watch. Never start `bun test/ci-emulator.ts start`, `bun test/ci-app.ts` or `bun test/e2e-build.ts` in a workflow without `bun test/ci-memory.ts` before it.
- A project with no flow has nothing to run: the task `flows` exits with 0 before the emulator and the build.
```ts
// test/ci-flows.ts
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
// test/ci-memory.ts: the gate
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
// test/ci-memory.ts: the watch
  const now = pressure()
  if (now >= critical) {
    clearInterval(watch)
    console.error(`The memory pressure of this Mac is critical (${now}). The watch stops "${[command, ...args].join(" ")}" and the emulator of the CI. Close the apps that use the most memory, then run the job again.`)
    stopChild()
    spawnSync("bun", ["test/ci-emulator.ts", "stop"], { stdio: "inherit" })
    process.exit(1)
  }
```
- A job on the Mac uses nothing that the developer uses: its own database, emulator, ports and folder. The `env` of each workflow has them. The AVD `ci` is made one time in the Device Manager of Android Studio, with the name `ci`. The database of the backend tests is on the port 5443, and the database of the flows on the port 5444: the developer has 5433 and 5434. The Worker of the flows is on the port 8797: the developer has 8787. The folder is the checkout that the runner makes inside the folder of the runner: the job never reads the checkout of the developer.
```yaml
# .github/workflows/ci.yml
env:
  CI_AVD: ci
  E2E_DEVICE: emulator-5580
  E2E_API_PORT: 8797
  E2E_DB_PORT: 5444
  CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: postgres://postgres:postgres@127.0.0.1:5443/postgres
```
- A self-hosted runner is only for a private repository. On a public repository, each person can open a pull request, and its code runs on the Mac. The setup step stops a job of a public repository on the Mac.
```yaml
# .github/actions/setup/action.yml
    - if: runner.environment == 'self-hosted' && !github.event.repository.private
      shell: bash
      run: |
        echo "This repository is public, and CI_RUNNER selects a self-hosted runner. A self-hosted runner is only for a private repository. Select the GitHub machine with this command, then push again: gh variable set CI_RUNNER --body ubuntu-latest"
        exit 1
```

## 3. The deploy
The deploy needs three secrets of the repository: `CLOUDFLARE_API_TOKEN`, `DATABASE_URL` and `EXPO_TOKEN`. `DATABASE_URL` is the address of the production database, for `drizzle.config.ts`.

Before the first deploy, the developer does two things one time, on the machine of the developer: the first store build, which makes the project on Expo, `eas.json` and the credentials, and the setup of Expo Update.
```sh
bunx eas-cli build --platform all
bunx eas-cli update:configure
```
- The Worker is deployed with the official action, after the migrations: `preCommands` runs `bunx drizzle-kit migrate` before the deploy.
```yaml
# ❌ the Worker goes out before its tables
      - run: bunx wrangler deploy
      - run: bunx drizzle-kit migrate
# ✅ .github/workflows/deploy.yml
      - uses: cloudflare/wrangler-action@v4
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          preCommands: bunx drizzle-kit migrate
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
```
- The store build of the app is made by Expo Build, started from the CI: `eas build` with `--non-interactive` and `--no-wait`. The job does not wait for the build. `test/ci-store.ts` starts the store build of each platform that has none.
```yaml
# .github/workflows/deploy.yml
      - uses: expo/expo-github-action@v8
        with:
          eas-version: latest
          token: ${{ secrets.EXPO_TOKEN }}
      - run: bun test/ci-store.ts
```
```ts
// test/ci-store.ts
    eas(["build", "--platform", platform, "--profile", "production", "--non-interactive", "--no-wait"], "inherit")
```
- A change of JavaScript only goes out with Expo Update: the fingerprint has a build, so `test/ci-store.ts` runs `eas update` for that platform. A new fingerprint gets no update: the app on the phones does not have its native code.
```ts
// ❌ an update on each deploy: after a native change, the JavaScript calls native code that the app on the phones does not have
eas(["update", "--channel", "production", "--message", commit, "--environment", "production", "--non-interactive"], "inherit")
// ✅ test/ci-store.ts
  } else {
    console.log(`${platform}: the fingerprint ${fingerprint.hash} has the build ${build.id} (${build.status}). The update goes out.`)
    eas(["update", "--channel", "production", "--platform", platform, "--message", commit, "--environment", "production", "--non-interactive"], "inherit")
  }
```
- The deploy asks Expo if the fingerprint has a build. A fingerprint with no build gets a store build. A fingerprint with a build gets an update. No file of the runner records it: a runner loses its files. For each platform, `eas fingerprint:generate` gives the fingerprint of the `production` environment, and `eas build:list` with `--fingerprint-hash` gives the builds of that fingerprint. A build that is errored or canceled is no build. A build that is in progress is a build.
```ts
// test/ci-store.ts
const platforms = ["android", "ios"]
// A build with one of these statuses is no build. A build that is new, in the queue, in progress or finished is a build.
const noBuild = ["ERRORED", "CANCELED", "PENDING_CANCEL"]
// ...
for (const platform of platforms) {
  const fingerprint = JSON.parse(eas(["fingerprint:generate", "--platform", platform, "--environment", "production", "--json", "--non-interactive"], "pipe")) as { hash: string }
  const builds = JSON.parse(eas(["build:list", "--platform", platform, "--fingerprint-hash", fingerprint.hash, "--build-profile", "production", "--limit", "50", "--json", "--non-interactive"], "pipe")) as ReadonlyArray<{ id: string; status: string }>
  const build = builds.find((candidate) => !noBuild.includes(candidate.status))
  if (build === undefined) {
    console.log(`${platform}: the fingerprint ${fingerprint.hash} has no build. The store build starts.`)
```

## 4. The hooks
- Git runs the hooks, with Lefthook. `bun install` installs them: after a clone, no person runs a setup command.
```sh
bun install    # installs the hooks: pre-commit, commit-msg and pre-push
```
- A commit runs the lint and the type check. A fault stops the commit.
```yaml
# lefthook.yml
pre-commit:
  jobs:
    - name: lint and typecheck
      glob: "*.{ts,tsx,js,mjs,mts}"
      run: bunx turbo run lint typecheck
```
- The message of a commit follows Conventional Commits, and it has no Claude attribution line: `commitlint.config.js`.
```sh
# ❌ no type, and an attribution line
git commit -m "Added the due date" -m "Co-Authored-By: Claude"
# ✅
git commit -m "feat(todos): a todo has a due date"
```
- A push runs the backend tests. A test that fails stops the push. The flows run in the CI only: a hook starts no emulator.
```yaml
# ❌ an emulator and a build on the machine of the developer at each push
pre-push:
  jobs:
    - name: flows
      run: bunx turbo run flows
# ✅ lefthook.yml
pre-push:
  jobs:
    - name: backend tests
      run: bunx turbo run test
```
- No hook is skipped. A hook that fails names the fault: correct the fault, then run the same git command again.
```sh
# ❌
git commit --no-verify -m "feat(todos): a todo has a due date"
LEFTHOOK=0 git push
```

## Review checklist
The check holds each other rule of this skill. It cannot check these items. Check them by hand. Reject the change if an item is true.
1. A shared file is not the same as its file in `assets/`.
2. `package.json` does not have the four tasks with their commands, or it has no `packageManager` field.
3. `.gitignore` does not have `.turbo/` and `.ci/`.
4. A workflow has `npm`, `npx`, `yarn` or `pnpm`.
5. The `runs-on` of a workflow is not `${{ vars.CI_RUNNER }}`.
6. A workflow has a second job, a `matrix`, an `if` with `runner.environment`, or a step for one runner only.
7. A workflow calls `maestro`, or it starts `bun test/ci-emulator.ts start`, `bun test/ci-app.ts` or `bun test/e2e-build.ts` without `bun test/ci-memory.ts` before it.
8. The `concurrency` of a workflow has `cancel-in-progress: true`.
9. The checkout of a workflow has no `clean: false`, or the step that stops the emulator has no `if: ${{ always() }}`.
10. A workflow deploys the Worker before `bunx drizzle-kit migrate`.
11. The message of a commit has no Conventional Commits type, or it has a Claude attribution line.
