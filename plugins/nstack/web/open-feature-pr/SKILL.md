---
name: open-feature-pr
description: Owns the branch, title, and body conventions for a pull request, plus the language rules, and the push straight to main for a repo that has no PRs. Use when an implementation checklist's work is complete and its PR must be opened, or its commits pushed to main. The skill opens the PR with gh and returns the URL, or pushes to main and returns the commit.
---

# Open Feature PR

Open the pull request for a completed implementation checklist, or push its commits to main.

**The push file.** `CLAUDE.md` in the root of the repo has one line that starts with `Build skills:`. Invoke the first skill of that line with the Skill tool, with the argument `push`. Its push file has the stack facts of a push: the entry conditions of a checklist, the tests before the push, what the push hook and the CI run check, and what to do when a step of the stack fails. This skill names no stack and no skill of a stack: where it says "the push file", read that part.

The checklist's kind sets the entry conditions. Make sure they are true before you start.

- **TDD implementation checklists:** every task in every section is `[x]`, and every line of its test section. The tracker Status is flipped. A checklist with both a `## Backend` and a `## Frontend + Integration` section gets one PR or one push, made by the frontend run; the backend run only commits locally. The review verdict's `fail` lines are fixed and committed before the push. The branch is pushed once; a later fix waits in a local commit for the next push.
- **Step implementation checklists:** every `## Done` item is `[x]`. The tracker Status is flipped.
- **The entry conditions of the push file** are true too.

## Straight to main

When the repo's `CLAUDE.md` says work goes straight to main, no PR opens, and this section replaces **Body template** through **Open it**. The branch name and the language rules still apply to each commit message. The entry conditions above still hold, with "the push" in place of "the PR". The body of the last commit before the push holds the `## Deviations` section of the body template, when the builder has any.

The flow has three parts, and each runs once: the push with its hook, the CI run of the pushed commit, and the deploy. The push file says what the hook checks and what the CI run checks. A deploy is a separate manual run, when a whole feature is on main. A push never deploys.

1. Rebase onto main: `git pull --rebase origin main`. When the rebase conflicts, follow the push file.
2. Run the tests that the push file names for this step.
3. Push, and send the output to a file: `git push origin HEAD:main > <scratch>/push.log 2>&1`. When the push is refused because main moved, go back to step 1.
4. Show `git log --oneline -1 origin/main` in your output: that commit is the shipped work, and a transcript-only watcher (e.g. `/goal`) verifies it. A checklist's PR Done item is met by this commit.
5. When the work holds a migration, run the staging migrate command that the repo's `CLAUDE.md` names, after the push succeeds and never before.
6. Watch the CI run of that commit. Use the full 40-character sha: `gh run list --branch main --event push --commit $(git rev-parse HEAD) --json databaseId -q '.[0].databaseId'`, then `gh run watch <id> --exit-status`. A short sha matches no run. Touch only the run of your own commit: never run `gh run rerun` or `gh run cancel` on the run of another commit, because another builder waits for it. A run that shows `cancelled`, and a command that prints no run id: follow the push file. A failed run is this task's to fix at once, in a new commit and push: main stays green. This run is the proof of the checklist's CI Done item: paste its id and `success`.
7. Deploy when the feature is whole. Read the tracker that lists this checklist. When every row's Status is `Done`, with this checklist's row ticked, run the deploy command the repo's `CLAUDE.md` names (for example `gh workflow run main.yml -f deploy=true`) as one command on its own, never chained with `&&` or `;` to another, and only after step 6 showed `success`: the deploy refuses a commit whose own run is not green. Then watch it the same way, with `--event workflow_dispatch`, and show its per-app lines: each app prints either that it is unchanged and gets no deployment, or the deployment it created. A tracker with an open row deploys nothing: a feature ships once, when its last checklist lands, never checklist by checklist. When `CLAUDE.md` names no deploy command, skip this step. **Gate:** the transcript shows the tracker's Status column and either the deploy run's per-app lines or the open row that stopped it.

## Branch and title

- Branch: use `<type>/<slug>` with a Conventional Commits type. Examples: `feat/invitations-schema`, `chore/packages-db`.
- Title: use the Conventional Commits format: `<type>(<scope>): <description>`. The type is one of `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`. Start the description in lower case: commitlint's `config-conventional` rejects a sentence-case subject. Write the title in the imperative. Use a maximum of 72 characters. Example: `feat(invitations): add invitations schema and repo`. The title must stay a valid commit message after a squash-merge.

## Body template

State what changed and why. Give enough context for a reader who did not see this session. The language rules below apply to every section. Use exactly these sections:

```
## What
1–3 sentences. What this PR does.

## Why
The problem it solves. Name the checklist (docs/<project>/checklists/NN-<slug>.md).

## How
One line per decision. Each line states a choice and its reason: approach chosen over
alternatives, tradeoffs, limitations. Apply this test to
each line: can a reviewer see this in the diff? If yes, delete the line.
Omit this section if there is nothing.

## Deviations
One line per choice the builder made alone, each with its reason: a choice the spec
left open, a change of scope, an `unsure` review line judged `not a fault`.
Omit this section if there is nothing.

## Verification
TDD checklists: the checklist's Manual verification steps, plus the test summary the push printed.
Step checklists: one line per Done item — the command, its result, and what it proves.
```

### A filled body

```
## What
Add the invitations table and its repository. The repository creates, reads, and
revokes one invitation.

## Why
The signup flow needs a stored invitation before it can send one. The checklist is
docs/growth/checklists/03-invitations-schema.md.

## How
The table stores the token as a hash, because a leaked row must not grant access.
The repository takes the transaction as an argument, so the service composes it with the
account write.

## Verification
The developer opens /invite and sees the new invitation in the list.
The backend tests pass: 1762 passed, 1 skipped. Main passes
with the same counts.
```

## Verification audience rule

Write the Verification section for a reviewer who did not see this session. Do not write relative words such as "baseline" or "same as before" without the values. Write "test counts equal main: 1762 passed, 1 skipped". Do not copy tool noise such as "3 successful, 3 total". State each check and its result in plain words. Do not describe detours from the run. The PR records the result, not the run.

## Language rules (title and body)

- Write complete sentences, each with a subject and a verb. Do not write fragments: not "No new dependencies.", but "This PR adds no new dependencies."
- Use the active voice. Use the imperative for the title and the What section.
- Write one idea per sentence. Use a maximum of 20 words per sentence.
- Use simple tenses only. Do not write noun stacks of more than 3 words.
- Never restate the diff file-by-file. The diff is on the PR.
- Do not use self-praise adjectives ("comprehensive", "robust", "significantly improves"). State what changed. Do not state how good it is.
- Do not include attribution lines or AI references.

## Check before you open

Check the title and the body against this list. Fix each failure before you run `gh`.

1. The title meets **Branch and title** above.
2. The body has the What, Why, and Verification sections. The body has the How section, or the How section has nothing to state.
3. Every How line passes the diff test in the template.
4. The Verification section meets the **Verification audience rule** above.
5. The title and the body meet every **Language rule** above.

## Open it

1. Push the branch, and send the output to a file: `git push -u origin HEAD > <scratch>/push.log 2>&1`. The push file says what the push hook runs, and which tests to run before the push when the hook does not run them. Copy the test summary into the Verification section.
2. Run `gh pr create` against the default branch, with the body read from a quoted heredoc. A body passed in `--body "…"` runs every backtick span in it as a shell command.

```bash
gh pr create --title "<title>" --body-file - <<'EOF'
<body>
EOF
```

3. Show the PR URL in your output. A transcript-only watcher (e.g. `/goal`) verifies it.

## When a step fails

A failure of the stack (a hook, a migration, the CI, the deploy): follow "When a step fails" of the push file.

- **`CLAUDE.md` has no `Build skills:` line.** Stop with this message: `The open-feature-pr skill did not start. The CLAUDE.md of this repo has no line that starts with "Build skills:". Add the line with the backend build skill and the frontend build skill of the repo, then start this run again.`
- **`git push` is rejected as non-fast-forward.** The remote branch moved. Run `git pull --rebase`. Then push again.
- **`gh` says to run `gh auth login`.** It is not authenticated. Run `gh auth status`. Ask the developer to run `gh auth login`. Do not open the PR by another route.
- **`gh` reports "no commits between main and the branch".** You are on `main`, or the branch holds no commit. Run `git log main..HEAD` to confirm. Commit the work on the feature branch, then push again.
- **`gh` reports that a pull request for the branch already exists.** The PR is open. Run `gh pr view --json url -q .url` and show that URL. Never open a second PR.
