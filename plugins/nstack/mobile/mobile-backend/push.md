# The push file of mobile-backend

For the `open-feature-pr` skill. It has the stack facts of a push in an Expo app with a Cloudflare Worker backend. The repo pushes straight to `main`: it has no pull request, and the session makes no branch.

## The entry conditions
- A TDD checklist: each task box and each line of `## The test lines` is `[x]`.
- A step checklist: the transcript shows the output of each `## Done` item.
- The file `docs/<project>/handoffs/NN-<slug>.md` exists. Its `## Review` section has the verdict of `mobile-review` and the `Fix:` line.
- A TDD checklist: each `## Done` item that the transcript proves is `[x]` and committed. The item of the tracker Status, the item of the commit on `main` and the item of the CI run are open, and the Status of the checklist in `docs/<project>/tracker.md` is `In progress`: the build closes them after the CI run shows `success`.

## The hook and the CI run
The hook of a push runs the backend tests: `bunx turbo run test`. It runs no flow. The CI runs `bunx turbo run typecheck lint test flows --affected`. Start no deploy: the developer starts the deploy.

## A rebase that conflicts
Correct the conflict in the files, run `bunx vitest run`, then `git rebase --continue`.

## The tests before the push
None: the hook of the push runs the backend tests.

## The CI run
Pushes that wait become one job of the newest commit. A run that shows `cancelled`: a later push took the place of this run. Stop and report the run id to the developer.

## When a step fails
- **A hook stops the push.** The hook names the fault. Correct the fault in a new commit, then run the same git command again. Never skip a hook: no `--no-verify`, no `LEFTHOOK=0`.
- **The command of the CI run prints no id, or the run shows `failure` and has no job.** A repository with no `CI_RUNNER` gives the two: first no run, then a run with the text `This run likely failed because of a workflow file issue`. Run `gh variable list --json name --jq '.[].name'`. When the output has no `CI_RUNNER`, stop with this message: `The CI started no job for the commit <sha>. This repository has no CI_RUNNER, and a repository with no CI_RUNNER starts no job. Run "gh variable set CI_RUNNER --body ubuntu-latest", then push a commit.` When the output has `CI_RUNNER`, stop and report the sha of the commit: the CI has no run for it.
- **The watch exits with a different status, and a job of the run shows `failure`.** The run is the work of this checklist. Read the fault: `gh run view <id> --log-failed`. Correct it in a new commit. Then do the steps of the push again.
