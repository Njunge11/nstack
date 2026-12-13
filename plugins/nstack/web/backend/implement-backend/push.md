# The push file of implement-backend

For the `open-feature-pr` skill. It has the stack facts of a push in a repo of this stack. The repo's `CLAUDE.md` says what each hook and the CI run check.

## The entry conditions

- **TDD implementation checklists:** every line of `## E2E tests` is `[x]`. The branch's backend test files are green, and `pnpm flows` passed for the checklist's flow file. The CI run of the pushed commit runs the full backend suite.
- **Step implementation checklists:** these checklists have no task boxes.

## A rebase that conflicts

When the rebase conflicts on a drizzle `meta/_journal.json` or `meta/NNNN_snapshot.json`, another task took the same migration number.

```bash
# Keep main's journal and snapshot: during a rebase --ours is main.
git checkout --ours -- <journal> <snapshot>
git add <journal> <snapshot>
# Delete the branch's own .sql file of that number.
git rm <the branch's NNNN_name.sql>
git rebase --continue
# When the rebase ends, run the repo's drizzle-kit generate and commit the new migration.
# Never merge two journals by hand: drizzle skips a migration whose `when` is older than one it already ran, with no error.
pnpm --filter <the package of the migration> db:generate
git add <the drizzle folder>
git commit -m "<type>(<scope>): <subject>"
```

## The tests before the push

Run `pnpm test:changed`: the backend tests that the changes since `origin/main` reach (Vitest `--changed`). A test runs when it imports a changed file, and a changed `package.json` or Vitest config runs each test.

## When a step fails

- **A pre-push hook fails.** Read the cause in the push's output file. Never push again only to see the output: each push runs the flows again.
- **The deploy run prints `Vercel refused the deployment` for an app.** The run fails after the migration already ran, so production runs the old code on the new schema until the next deploy. Read the error in the run's log, fix the cause, and run the deploy command again: an app already deployed prints that it is unchanged and gets no second deployment.
