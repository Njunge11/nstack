# Implement Steps: the mobile path

Execute a step checklist of an Expo app with a Cloudflare Worker backend: work that changes only the structure of the code, not what the software does. The checklist drives the work: the planner writes it before this skill runs. This skill runs in the session that the developer starts with the /goal command of the checklist.

**Checklist:** the **Argument** line of `SKILL.md`: the path of the checklist (`docs/<project>/checklists/NN-<slug>.md`). With no path, find it in the tracker (`docs/<project>/tracker.md`).

**The Domain:** the `## Scope` of the checklist names it. `Domain: backend` is the skill `mobile-backend`. `Domain: frontend` is the skill `mobile-ui`. A checklist with no Domain line is backend.

## The work
1. **Open the checklist, then load the skills.** Read the `## Scope` of the checklist. Then load these skills with the Skill tool, one call each: the skill of the Domain, and `mobile-tests`. Load `mobile-agent` when the checklist names a tool of the chat, a prompt or a chat card. Load `mobile-ci` when the checklist names a workflow, a hook or the turbo config. When a loaded skill has a shared file that the project does not have, do its part "The shared files, before other work" now, and commit the result. **Gate:** the transcript shows one Skill call for each skill of this step, before step 2.
2. **Stay on the branch.** Make no branch. Commit on the branch that the session is on.
3. **Record the baseline.** Before the first change, run the check of `mobile-tests`, one command after the other: `bunx tsc --noEmit`, `bunx expo lint`, `bunx vitest run`. For `Domain: frontend`, also run the flows: `bun test/e2e-build.ts`, then `bun test/e2e.ts`. Record each command, the counts of its last summary, and its exit status. The `## Done` items compare with these counts. **Gate:** the baseline runs and their counts are in the transcript.
4. **Execute the `## Steps` section in order**, one step at a time. Each step is a mechanical rule: do exactly what it names, and nothing more. The step list never changes: never add, remove or reword a step. The skill of the Domain governs each change. Commit each step that changes files as one commit. The hook of a commit runs the lint and the type check. A hook that fails names the fault: correct the fault, then run the same git command again. Never skip a hook: no `--no-verify`, no `LEFTHOOK=0`. The message of a commit follows Conventional Commits, with the type of the Scope of the checklist, and it has no Claude attribution line. **Gate:** each step is executed, in order.
5. **Run the check, then walk the lists.** Run the commands of step 3 again. Then check each item of the `## Review checklist` of each skill of step 1 against your diff (`git diff origin/main`). Correct each item that is true. Commit the corrections as one commit. **Gate:** each list has its count line and one line for each corrected item, and each command exits with 0 with the counts of the baseline.
6. **Write the handoff and set the tracker.** Write `docs/<project>/handoffs/NN-<slug>.md` in the **Handoff format**. The `handoffs/` folder is next to the folder of the checklist. Then set the Status of the checklist in `docs/<project>/tracker.md` to `Done`. Commit the two files. **Gate:** the two files are committed.
7. **Start the review.** First read the handoff: when its `## Review` section has a verdict, the review ran, and you do not start it again. Load `mobile-review` with the Skill tool, with the path of the checklist as its argument. It runs in a separate agent that has none of this session and changes no file. It returns a verdict. Never walk its parts yourself. A step checklist has no test line, and the review finds none. Write the verdict whole into the `## Review` section of the handoff at once: a compaction cuts the transcript, not the file. **Gate:** the `## Review` section has the verdict.
8. **Correct each fault in one commit.** Apply the change that each fault line names. Only a fault line gets a change. Run the commands of step 3 again. Commit: `fix(<slug>): the faults of the review`. Then write the `Fix:` line of the handoff. A verdict whose last line is `next: push` needs no commit: the `Fix:` line is `No fault.` The review runs one time for one checklist: never start a second review, and never walk the lists over the correction (measured: one run made 18 reviews and ran 3 h 15 min longer). When a fault line asks for a change that a step or the skill of the Domain forbids, stop and report the line and the conflict. **Gate:** one commit after the review corrects each fault, or the verdict has none, and each command exits with 0 with the counts of the baseline.
9. **Prove the `## Done` items.** For each item: run its command, paste the command with its last summary and its exit status, and tick the box. Tick the item of the commit on `main` and the item of the CI run too: no later push carries a tick, and the push and its CI run are their proof in this transcript. Commit the checklist. **Gate:** each box is `[x]`.
10. **Push.** Load `open-feature-pr` with the Skill tool, and do its steps. **Gate:** `git log --oneline -1 origin/main` shows the pushed commit, and the CI run of that commit shows `success`.
11. **Return the proof** in the **Proof format**. A watcher that sees only the transcript verifies the work from it.

### Handoff format
```markdown
# NN — <checklist name>
## What shipped
- <one line for each step, in the order of the checklist>
## Deviations
- <each choice that a step leaves open, and what you did — or "None.">
## Follow-ups
- <what the next checklist needs from this one — or "None.">
## Review
<the verdict of mobile-review, whole>
Fix: <the one commit that corrects its faults> — or: No fault.
```

### Proof format
```
skills    <the skill of the Domain>, mobile-tests — and mobile-agent, mobile-ci when step 1 loaded them
checklist docs/<project>/checklists/NN-<slug>.md — the steps 1 to N executed in order, one line for each step
lists     mobile-backend: 16 items, 1 corrected — src/features/todos/api/todos.service.ts:76 (item 7)
review    <the verdict of mobile-review, whole>
fix       <the commit that corrects each fault, and the check after it> — or: No fault.
done
 [x] bunx vitest run — 9 passed, exit 0 (baseline 9) — one line for each `## Done` item, first to last
tracker   docs/<project>/tracker.md — NN Status: Done
push      <the line of `git log --oneline -1 origin/main`, the run id and `success`>
```

## Reads
The context is the budget. A build that fills it compacts, and a compacted build forgets what it did (measured: one build compacted 7 times and ran its review 18 times).
- Read the lines that a step needs, with the Read tool on a range. Never read a whole source file: no `cat <file>`.
- Read the diff one time for each step that needs it: never run `git diff origin/main` two times in one step.
- A run that passes prints its summary: paste the summary, never the whole output.
- Write what a later step needs into the handoff as soon as you have it, never only into the transcript.

## When a step fails
- **A skill of step 1 does not load.** Stop and report the name of the skill and the error. Never build from memory of a skill.
- **The path of the checklist names no file.** Do not guess a path. Take the path from the row of the checklist in `docs/<project>/tracker.md`. With no such row, stop and report the missing file.
- **A command of the baseline does not exit with 0.** The fault was in the project before this checklist. Correct it in one commit before the first step, then record the baseline.
- **A command of the check fails after a change.** The change changed behavior. Correct the code until the command exits with 0 with the counts of the baseline. Never change a test to get there. The one exception is a test that names a moved path or import: change that name, and keep each assertion.
```ts
// ❌ a test changed to pass: the expected value follows the output
      expect(res.status).toBe(500)
// ✅ only the import of the moved file changes
import { Db } from "../../../server/Db"
```
- **A step conflicts with a rule of the skill of the Domain.** Stop and report the conflict. Never execute the step, and never reword it.
- **The review returns no verdict.** Start it one more time. When it fails again, write the failure into the `review` line of the proof and stop. Never walk its parts in its place.
- **The verdict starts with `The review did not start.`** The review did not run. Do what the message says, then start the review again.
- **A watcher says that the verdict is older than the last commit, or asks for a review of the correction.** The verdict is the one review of step 7, and the commit after it is its correction. Do not start the review again. Show the watcher the `## Review` section of the handoff.
- **A step leaves a choice open.** Never ask the developer a question in the run: under a goal nobody answers, and the run waits (measured: 24 min for two questions). Take the plain reading of the step, do it, and record the choice in the Deviations of the handoff. Only a conflict between a step and the skill of the Domain is a stop.
- **A step of the push fails.** Use **When a step fails** of `open-feature-pr`.
