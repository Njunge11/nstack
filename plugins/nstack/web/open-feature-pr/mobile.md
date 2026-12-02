# The push to main

Push the commits of one complete checklist to `main`. The commits are on the branch that the session is on: make no branch. The lane that built the checklist loads this skill as its last step.

## Before the push
Each line is true before step 1. When a line is false, go back to the lane and make it true.
- A TDD checklist: each task box and each line of `## The test lines` is `[x]`.
- A step checklist: the transcript shows the output of each `## Done` item.
- The file `docs/<project>/handoffs/NN-<slug>.md` exists. Its `## Review` section has the verdict of `mobile-review` and the `Fix:` line.
- The Status of the checklist in `docs/<project>/tracker.md` is `Done`.
- Each `## Done` item is `[x]` and committed, also the item of the commit on `main` and the item of the CI run: no later push carries a tick. Steps 3 and 5 are the proof of these two items, in this transcript.

## The steps
Do the steps in this order.
1. Rebase on `main`: `git pull --rebase origin main`.
2. Push: `git push origin HEAD:main`. The hook of a push runs the backend tests: `bunx turbo run test`. It runs no flow: the flows run in the CI only.
3. Show the commit: `git log --oneline -1 origin/main`. That commit is the shipped work. A watcher that sees only the transcript reads this line.
4. Find the CI run of the commit. Use the full sha of 40 characters: a short sha matches no run.
5. Watch the run until its end. The CI runs `bunx turbo run typecheck lint test flows --affected`. When the watch exits with 0, paste the run id and `success`.
```sh
gh run list --branch main --event push --commit $(git rev-parse HEAD) --json databaseId -q '.[0].databaseId'    # step 4
gh run watch <id> --exit-status                                                                                 # step 5
```
Start no deploy: the developer starts the deploy.

## When a step fails
- **Step 2 is refused because `main` moved.** Do step 1 again, then step 2.
- **A hook stops the push.** The hook names the fault. Correct the fault in a new commit, then run the same git command again. Never skip a hook.
```sh
# ❌
git commit --no-verify -m "feat(todos): a todo has a due date"
LEFTHOOK=0 git push
# ✅ after the commit that corrects the fault
git push origin HEAD:main
```
- **Step 4 prints no id.** Run `gh variable list --json name --jq '.[].name'`. When the output has no `CI_RUNNER`, stop with this message: `The CI started no job for the commit <sha>. This repository has no CI_RUNNER, and a repository with no CI_RUNNER starts no job. Run "gh variable set CI_RUNNER --body ubuntu-latest", then push a commit.` When the output has `CI_RUNNER`, stop and report the sha of the commit: the CI has no run for it.
- **Step 5 exits with a different status, and the run shows `failure`.** The run is the work of this checklist. Read the fault: `gh run view <id> --log-failed`. Correct it in a new commit. Then do the steps 1 to 5 again.
- **The run shows `cancelled`.** Pushes that wait become one job of the newest commit: a later push took the place of this run. Stop and report the run id to the developer.
- **`gh` says to run `gh auth login`.** Stop with this message: `The GitHub CLI is not signed in. Run "gh auth login", then start this skill again.`
