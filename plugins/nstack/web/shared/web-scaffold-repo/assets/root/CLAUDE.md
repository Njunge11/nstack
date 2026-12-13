# CLAUDE.md

{{PROJECT}}: {{ONE_LINE}}. {{APPS_SENTENCE}} share one Postgres database (a
Supabase project) through internal packages. The specs are `docs/spec/`, the
technical decisions `docs/architecture.md`, the build plan
`docs/build/tracker.md` with its checklists.

This repo was set up by the nstack `web-scaffold-repo` skill. A convention below is
changed in that skill first, then here: the skill is the source, this file is
one copy.

Build skills: implement-backend, implement-frontend.

## Commands

Run from the repo root: `pnpm dev`, `pnpm build`, `pnpm lint`,
`pnpm typecheck`, `pnpm test`, `pnpm format`, `pnpm flows`, `pnpm screens`.
`pnpm verify` runs lint, typecheck, build and the backend tests in one
parallel turbo run: the tasks of the `ci` workflow.

- `pnpm lint` is oxlint: each package with lint has an `oxlint.config.ts`,
  and the nstack gates are `packages/lint-config`. `pnpm typecheck` is
  `bun check`, the type checker of Bun. The `typescript` package is
  version 7 in each package: it has the fast `tsc` and no compiler API for
  JavaScript, so a tool that loads that API does not work. `pnpm format` is `bun fmt`;
  `bunfig.toml` lists the files that it skips. `next build` does not check
  the types a second time (`typescript.ignoreBuildErrors` in each
  `next.config.ts`): `pnpm typecheck` is the one type check.
- `pnpm test` runs the backend tests on PGlite. They need no database.
- `pnpm test:changed` runs the backend tests that the changes since
  `origin/main` reach (Vitest `--changed`). `ci` runs each test.
- `pnpm flows` and `pnpm screens` run the end-to-end tests and the design
  check on the built app and a database of their own (see "Screens and
  flows").
- `pnpm --filter {{SCOPE}}/db db:check` proves `DATABASE_URL` answers;
  `db:push` pushes the schema to it with no prompt (`--force`: the one
  database is the dev database, and a builder runs it unattended);
  `db:seed` writes the seed account; `db:generate` and `db:migrate` write
  and apply migrations.
- `.env` at the repo root holds `DATABASE_URL` (the Supabase session-pooler
  URI, port 5432), `AUTH_SECRET` and `AUTH_URL`. Git ignores it;
  `.env.example` lists every key.

## Conventions and layout

The nstack plugin skills are the standard. Invoke them with the Skill tool
before the work, and every change must follow their rules:

- every file: `nstack:web-structure` places it
- backend work: `nstack:trpc-backend-standards`, `nstack:trpc-backend-tests`
- frontend work: `nstack:frontend-standards`, `nstack:e2e-tests`. There are two
  test layers: backend tests on PGlite, and end-to-end tests on the built
  app. No test draws a component in jsdom.
- a flow with stages that outlive one request is an XState machine built to
  `nstack:state-machines`. Never derive a stage from data instead.
- a feature slice: `nstack:implementation-planner` writes the checklist, the
  `/goal` session builds it with the `nstack:implement-*` skills, and the
  read-only `nstack:*-feature-reviewer` agents review it

## Always

- Work goes straight to `main`. There are no PRs. A builder works on a local
  branch in its worktree, commits locally after each task, and pushes once,
  when every Done item holds and the review fixes are committed:
  `git push origin HEAD:main`. When the push is refused because main moved,
  run `git pull --rebase origin main` and push again. The `ci` workflow on
  the pushed commit is the one check: lint, typecheck, build and the full
  suite.
- Each pushed commit has its own `ci` run. The workflow has no `concurrency`
  group, and no change adds one: builders push in parallel, and a group
  makes one builder's push cancel another builder's run. A builder touches
  only the run of its own commit: never `gh run rerun` or `gh run cancel` on
  the run of another commit. A run that shows `cancelled` is re-run once; a
  second `cancelled` goes to the developer, not to a third run.
- A `ci` job that reaches its time limit also shows as `cancelled`
  (`The job has exceeded the maximum execution time`). The fix is more
  shards in the workflow's `test` matrix, never a re-run and never a higher
  limit.
- The hooks are Lefthook (`lefthook.yml`). A commit runs `bun fmt` on the
  staged files, then lint and typecheck (one turbo run), then commitlint. A
  push runs the flows only. A subject starts in lower case and carries no
  attribution trailer. Never pass `--no-verify` and never set `LEFTHOOK=0`,
  on a commit or a push.
- Migrations stay in order: a second task that adds a migration deletes its
  own and runs `pnpm --filter {{SCOPE}}/db db:generate` again on top of main,
  never edits `drizzle/meta/_journal.json` by hand.
- Never start `next dev` or `next start`, and never use a dev port (3000
  and up): the developer runs the app there. Verify with `pnpm build`, the
  tests, `pnpm flows` and `pnpm screens`.

## A builder

- The task list of a checklist does not change: tick items, and never add,
  remove or reword one.
- Fix the code, not the test. The one exception is a test that contradicts
  the spec.
- The spec wins. When the checklist contradicts the spec, build what the
  spec says, and list it in the last message.
- Never ask questions. When the spec leaves a choice open, take its plain
  reading.
- When you are stuck on how to build something, look only in this repo's
  code, the library's official docs, its source code and its issue tracker.
  Never use a blog or a forum.
- A test that fails on and off: run its file a maximum of 3 times, and never
  loop a run. Then report the test's name, the failure text and how many of
  the 3 runs failed. Find the cause by reading.
- When a step fails 3 times (the review does not start, a tool crashes), go
  on with the next step, and report the failure in the last message.
- The last message lists each choice made alone, one line each, and each
  failure that the work went on past.

## Screens and flows

`packages/e2e` is the Playwright end-to-end suite, built to the nstack
`e2e-tests` skill, which holds each rule. It builds one app, starts it
headless on its own port (3100 and up), signs in with the seed account and
stops the server at the end. No window opens. It refuses a server that
already answers on its port.

- `pnpm flows` runs each flow in `packages/e2e/flows/<app>/`;
  `pnpm flows <name>` runs one file; `APP=<app>` picks the app. The name is
  compared with the path of a file inside `packages/e2e`, never with the
  name of the worktree.
- The run has its own database: a PostgreSQL server on this machine
  (`packages/e2e/support/test-database.ts`), never the database of `.env`.
  The run starts it, writes the schema and the seed, and stops it at the
  end. Its data folder is `packages/e2e/.output/postgres` of the main
  checkout. Data that a flow needs and no flow makes is in a seed command
  of `START_DATA`, never put in the test database by hand.
- One run at a time on this machine: each worktree uses the same ports and
  the same test database. `pnpm screens` and `pnpm flows` wait for the run that
  holds the lock (`e2e.lock` in the shared git folder,
  `packages/e2e/support/run.ts`), and print that they wait. Never start
  Playwright in a different way, never start a second run to get past the
  wait, and never remove the lock of a run that is active.
- No flow sets a time limit (`test.setTimeout`, `test.slow`, a `timeout` of
  `describe.configure` or of a step). Each step of `flowSteps` has the
  limit of the config, and a test gets that time for each step: a step that
  hangs fails in that time. A step that needs more time is two steps.
  `pnpm lint` refuses a limit in a flow.
- `SCREENS="<Design>=<path>" pnpm screens` draws a route and its design,
  `docs/designs/<Design>.dc.html`, at the same window size, and fails on a
  difference of look. The design of a screen is its source file: the repo
  holds no picture of a design.
- Each run writes its report to `packages/e2e/.output/report/`. The report
  is the evidence of a run, never a task for the developer.
- The flows do not run in `ci`: it has no database. The pre-push hook runs
  them on this machine, one run at a time, and refuses the push on a
  failure. Commit the work, run the tests, then push one time: the push
  runs the full flow suite of each app that it changes. turbo selects the
  apps: each suite is a task (`flows:<app>`), and the `inputs` of the task
  in `packages/e2e/turbo.json` name the files that the suite tests. A
  change in a shared package runs each suite. A push that changes only
  flow files runs only those files. A push of documents or unit tests has
  no run. `pnpm flows:all` runs each suite outside a push. A new app gets
  its task, and a new folder that the flows test goes into the `inputs`.
- Each test makes its own data and takes it away at its end. Data that it
  cannot take away carries one fixed marked name.
- Built screens that keep their look: none yet. When the developer changes
  a built screen after its design, name the screen here. No builder then
  changes its look to equal the design, and no flow uses `expectDesign` on
  it.
- Each other screen and each other part looks like its design, also a part
  that an earlier checklist built. A difference that the design check or a
  review finds on it is a fault: the builder fixes it in the shared part.
- A stock shadcn part (a badge, a button) keeps its stock size and weight.
  A few pixels of height or one step of weight between it and the design is
  not a difference, and it is never a question for the developer.
- A flow that uploads a file calls `carryUploads(page)`
  (`packages/e2e/support/file-store.ts`): the run sends the upload to the
  real store itself. No port of a run goes into the CORS of a bucket.
