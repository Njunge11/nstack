# The push file of implement-backend

For the `open-feature-pr` skill. It has the stack facts of a push in a repo of this stack.

## The entry conditions

- **TDD implementation checklists:** every `E<n>` line of `## E2E tests` is `[x]`. The branch's backend test files are green and `pnpm flows` passed for the checklist's flow file; the full suite runs once, in the push, or in the CI run of the pushed commit when the repo pushes straight to main.
- **Step implementation checklists:** these checklists have no handoff file and no task boxes.

## The hook and the CI run

The pre-push hook runs the full flow suite of each app that the push changes, and refuses the push on a failure (`e2e-tests`, **The pre-push gate**): the machine that pushes has the database, and the CI has none. In some repos it also refuses a branch behind main and a migration journal out of order. It runs no lint, no typecheck and no backend test. The CI run of the pushed commit is the check of those: lint, typecheck, the build and the backend suite, for the packages changed since the last green run. The deploy refuses a commit whose own CI run is not green, migrates production, and asks the host for one deployment per app that changed since the commit the host last built for it; an unchanged app gets no deployment.

## A rebase that conflicts

When the rebase conflicts on a drizzle `meta/_journal.json` or `meta/NNNN_snapshot.json`, another task took the same migration number. Keep main's journal and snapshot: during a rebase `--ours` is main, so run `git checkout --ours -- <journal> <snapshot>`. Delete the branch's own `.sql` file of that number with `git rm`, then `git rebase --continue`. When the rebase ends, run the repo's `drizzle-kit generate` and commit the new migration. Never merge two journals by hand: drizzle skips a migration whose `when` is older than one it already ran, with no error.

## The tests before the push

- Straight to main: Run `pnpm test:changed`: the backend tests that the changes since `origin/main` reach (Vitest `--changed`). A test runs when it imports a changed file, and a changed `package.json` or Vitest config runs each test. Nothing else runs them before the push: the hook runs the end-to-end tests only, and the CI run is the first full backend suite. A repo with no `test:changed` script runs this checklist's backend test files by name, in one `vitest run`.
- A PR: The repo's pre-push hook runs the end-to-end tests (`e2e-tests`, **The pre-push gate**), and in a repo with PRs the full backend suite too. When the repo has no pre-push hook that runs the backend tests, run the full backend suite once before the push instead.

## The CI run

Each pushed commit has its own run, and no other push cancels it: the `ci` workflow has no `concurrency` group, and no task adds one. A run that shows `cancelled` is read first: `gh run view <id>`. When a job prints `The job has exceeded the maximum execution time`, the suite outgrew one machine, and a re-run reaches the limit again: apply **When a step fails**. Any other `cancelled` run gets `gh run rerun <id>` once. When it shows `cancelled` a second time, stop and report the run id to the developer: a second re-run starts a loop in which two builders cancel each other.

## When a step fails

- **The pre-push hook says origin/main has new commits.** Another task pushed first. Go back to step 1 of **Straight to main**.
- **The pre-push hook refuses the migration journal.** A rebase left a migration whose `when` is older than one main holds. Delete the branch's own migration, run the repo's `drizzle-kit generate` again, commit, and push again. Never edit the journal by hand.
- **A pre-push hook fails.** The hook failure is part of the work. Read the cause in the push's output file; never push again only to see the output, because each push runs the tests again. A failed end-to-end test is a fault a person meets in the built app: follow **A test that fails** of the `e2e-tests` skill, and fix the app. Fix the cause, then push again. Never pass `--no-verify`, and never set `LEFTHOOK=0`.
- **A CI job prints `The job has exceeded the maximum execution time`.** The run shows as `cancelled`, but no one cancelled it: the suite takes longer than the job's time limit. Never re-run it and never raise `timeout-minutes`. Read the `Duration` line of each package in the run's log. In the `ci` workflow's `test` matrix, give the slow package its own entries, one per shard (`--filter=<package> -- --shard=1/4` to `--shard=4/4`), and keep one entry for the other packages (`--filter=!<package>`). Commit, push, and watch the new run: each job ends in less than 5 minutes.
- **The deploy run says main's own run is not `success`.** The pushed commit's CI run has not finished, failed, or was cancelled. Finish step 6 of **Straight to main** first: a green run for the commit at origin/main. Then run the deploy command again, on its own.
- **The deploy run prints `Vercel refused the deployment` for an app.** The run fails after the migration already ran, so production runs the old code on the new schema until the next deploy. Read the error in the run's log, fix the cause, and run the deploy command again: an app already deployed prints that it is unchanged and gets no second deployment.
- **`git push` is rejected as non-fast-forward.** After the rebase, run the branch's test files again. Then push again: the push runs the full suite.
