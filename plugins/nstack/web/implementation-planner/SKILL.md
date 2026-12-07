---
name: implementation-planner
description: Converts a spec doc into a tracker and implementation checklists. Each implementation checklist is one slice, shipped as one PR or one push to main, and holds the tasks that implement it. The tracker lists every implementation checklist with its status and its /goal run command. Work that changes what the software does gets a TDD implementation checklist, which a builder implements with the build skills of the repo. Work that only changes the code's structure gets a step implementation checklist, which the implement-steps skill executes step by step. The skill audits the repo first, and asks the developer when the spec leaves a decision open. Use when the developer runs /nstack:implementation-planner with a doc path, or asks to plan a spec's implementation, to split a spec doc into checklists or PRs, or to write a spec's project tracker.
---

# Implementation planner

Author documents only. Do not write code or tests. Do not create branches. Do not run the implementation checklists.

## Instructions

### Step 1: Read the spec

The spec is the doc at `$ARGUMENTS`. Read the full document.

### Step 2: Audit the repo

First find the build skills of the repo. `CLAUDE.md` in the root of the repo has one line that starts with `Build skills:`. The line names two skills: the backend build skill, then the frontend build skill. Invoke each one with the Skill tool, with the argument `plan`, one call each. Each one gives its plan file. The two plan files have each part that differs between stacks: the baseline of the repo, the test skills, the format of a checklist section, the designs, and the checks of that section. This skill names no stack and no skill of a stack: where it says "the plan file", read that part there. **Gate:** the transcript shows the two calls before any other work of this step.

Then check the baseline of the repo, as the plan file states. Write the Done items in the form that matches `CLAUDE.md`: the straight-to-main form when it says that work goes straight to main, the PR form otherwise.

Then read the codebase and collect the context this spec's implementation checklists need: what already exists, what must be added, what must change to implement the spec. Every fact about the repo that you write into an implementation checklist must be verified against the repo in this session, not from memory.

**Parts that wait.** When the tracker exists, read it before the code. A section of the tracker lists the parts and the test lines of earlier specs that wait for a later spec. Each row that waits for this spec is work of this run: give it a task or a test line in a checklist of this run, name in that task what is built already (the checklist that built it and the files), and take the row out of the waiting section. A part of this spec that needs a spec with no checklist yet goes in no checklist of this run: add a row for it to the waiting section, with the spec that it waits for. So no part is built two times and no part is lost between two specs.

### Step 3: Resolve gaps with the developer

Two kinds of gap stop the work:

1. The spec leaves undecided a detail the implementation checklists need.
2. The audit shows the spec is wrong about the repo.

A detail that a skill of the repo decides is not a gap. Where a search, a filter or a sort runs, where its state lives, which layer owns a query: the skill decides, and the checklist follows it. Do not ask the developer to choose.

In both cases, ask the developer. Write the resolution into the spec doc. Then continue from the amended spec. Do not design the answer yourself.

Write each resolution into the spec as the rule it sets, in the spec's own words. The spec holds rules only: never a `Developer said:` line, a quote of the developer, or a note that the developer was asked. A `Developer said:` line an earlier run left in the spec loses its quote and keeps its rule. Keep the developer's answer to each gap, word for word, from this session, for the run's final report: one line per resolution, the rule it set and the answer that set it. A resolution with no answer from this session is one you designed: delete it from the spec and report the gap as open. The final report is the audit trail Step 5 checks.

### Step 4: Split the work into implementation checklists

Split the spec's work into implementation checklists. One implementation checklist is one slice, shipped as one PR or one push to main: the smallest change a person can verify on the running app. A slice carries everything that outcome needs — the backend, the frontend, and any migration, agent tool, machine, hook or seed on the path between them. A backend change nobody can see on a screen is not a slice: it belongs inside the slice that makes it visible. Order the checklists so that each one depends only on earlier ones.

A checklist holds at most 15 tasks, its `## Backend` and `## Frontend + Integration` sections together. The lines of a test section are not tasks and do not count. A builder's context compacts about every 15 commits; each compaction reloads the skills and cuts the proofs a goal watcher reads (measured on four runs: slices of 13 and 14 commits built in 81 and 170 min with 2–3 compactions; a slice of 45 commits took 361 min with 7 compactions and 34 skill loads). A slice that needs more than 15 tasks splits into two checklists in order, at a point where the first is still verifiable on the running app. When no such point exists, keep it whole and write the task count in its tracker row.

A builder is the session that executes one implementation checklist, task by task: the developer starts it with the checklist's /goal command, and it runs the build skills itself, with no builder subagent. Only the review runs in a subagent, read-only.

Before you write the first section of a domain, invoke the test skills that the plan file of that domain names, with the Skill tool, one call each. **Gate:** the transcript shows each call before the first checklist file is written.

Write each implementation checklist as `docs/<project>/checklists/NN-<slug>.md`. One question decides which checklist to write: **does the work change what the software does?**

- Yes: write one TDD implementation checklist for the slice. Each section follows the format of the plan file of its build skill: `## Backend` from the backend build skill, `## Frontend + Integration` from the frontend build skill. A slice that touches both domains holds both sections in the one file, backend first, and one `## Done` at the end that merges the items of the two formats. A slice with a screen follows the rule of the plan file for such a slice. A checklist with only a `## Backend` section has a `## Manual verification` section with at least one step.
- No — the work only changes the code's structure: write a step implementation checklist, per the **Step implementation checklist** section of this skill. Its `Domain` line names the domain.
- Work that changes both behavior and structure: split it into a TDD checklist and a step checklist. If the answer is unclear, ask the developer.

When designs come with the spec, list each design of the slice in a `## Designs` section, as the plan file of the frontend build skill states.

Also give each implementation checklist its Conventional Commits type (`feat`, `fix`, `chore`, `refactor`, ...). The type names its branch and PR title. It does not decide which checklist to write.

Then write the tracker as `docs/<project>/tracker.md` — fill the **Tracker template** at the end of this skill. The tracker carries each implementation checklist's /goal run command:

In each command, `<backend build skill>` and `<frontend build skill>` are the two names of the `Build skills:` line.

For a TDD implementation checklist with both a `## Backend` and a `## Frontend + Integration` section:

```
/goal the <backend build skill> skill was run on docs/<project>/checklists/NN-<slug>.md for its Backend section, then the <frontend build skill> skill was run on the same checklist for its Frontend + Integration section, and every item in its Done section is shown satisfied in the transcript. Every step under Manual verification is the developer's check and never holds the goal open. The review verdict is the last review run's verdict. When a skill tells the builder to stop, and the builder gave the stop message of that skill, the goal is impossible in this session: only the developer can do what the message names.
```

For a TDD implementation checklist with only a `## Backend` section:

```
/goal the <backend build skill> skill was run on docs/<project>/checklists/NN-<slug>.md and every item in its Done section is shown satisfied in the transcript. Every step under Manual verification is the developer's check and never holds the goal open. The review verdict is the last review run's verdict. When a skill tells the builder to stop, and the builder gave the stop message of that skill, the goal is impossible in this session: only the developer can do what the message names.
```

For a TDD implementation checklist with only a `## Frontend + Integration` section:

```
/goal the <frontend build skill> skill was run on docs/<project>/checklists/NN-<slug>.md and every item in its Done section is shown satisfied in the transcript. Every step under Manual verification is the developer's check and never holds the goal open. The review verdict is the last review run's verdict. When a skill tells the builder to stop, and the builder gave the stop message of that skill, the goal is impossible in this session: only the developer can do what the message names.
```

For a step implementation checklist:

```
/goal the implement-steps skill was run on docs/<project>/checklists/NN-<slug>.md and every step and every Done item in it is shown satisfied in the transcript; for each Done item the pasted proof is the command, its final summary output, and its exit status — full output is not required. The review verdict is the last review run's verdict. When a skill tells the builder to stop, and the builder gave the stop message of that skill, the goal is impossible in this session: only the developer can do what the message names.
```

### Step 5: Check your output

Check every file you wrote. Fix every miss, then check again.

1. Open every checklist link in the tracker table. The file must exist. A tracker entry that links to a missing file cannot be run.
2. List the files in `checklists/`. Every file must appear in the tracker table. An implementation checklist missing from the tracker is never built.
3. Read each /goal run command. The path in it must equal the real path of the implementation checklist it runs. With a wrong path, the checklist can never pass its /goal check.
4. Checklist numbers must agree across the tracker table, the filenames, and the run-command labels. No two implementation checklists share a number.
5. Each /goal command must match its template in Step 4: the TDD command that matches the sections the checklist holds, the step command for a step implementation checklist.
6. Every task checkbox in every implementation checklist must be `[ ]`. The builder ticks boxes, not you.
7. Every implementation checklist this run created must have Status `Not started` in the tracker. A checklist that was already in the tracker before this run keeps its Status.
8. Every section heading and label in every implementation checklist must come from its template. A label copied from an older document in the repo does not belong — the template decides the format, not the documents already there.
9. Every resolution this run wrote into the spec has a line in the run's final report that quotes the developer's own answer from this session. A resolution without one is deleted from the spec, and its gap is reported as open in the run's final report. The spec holds no `Developer said:` line and no quote of the developer.
10. No task is only a test. A task that names a test file and no behavior of its own (`<file>.test.ts covers …`, "the tests for …") is folded into the task whose behavior it tests: its cases join that task's text, and the tests-only task is deleted. The builder writes a task's tests in that task's commit, so a tests-only task can never get its own commit, and the Done item "one commit per task" then fails after the branch is pushed, where only a history rewrite could meet it.
11. No task writes, runs or names an eval, and no `## Done` item waits on one. Delete such a task; the developer's own eval run stays under `## Manual verification`.
12. No two `## Done` items prove the same thing. Merge them into one.
13. Each check of step 5 of each plan file passes.

When every check passes, you are done.

## When a step fails

- **`$ARGUMENTS` is empty, or the spec doc does not exist.** Do not guess a path. Ask the developer for the spec doc's path.
- **The developer does not resolve a gap from Step 3.** Stop and report the open question. Never design the answer yourself. Never write a checklist over a gap.
- **`CLAUDE.md` has no `Build skills:` line.** Stop with this message: `The planner did not start. The CLAUDE.md of this repo has no line that starts with "Build skills:". Add the line with the backend build skill and the frontend build skill of the repo, then start the planner again.`
- **`docs/<project>/tracker.md` already exists.** Add this run's rows and run commands to it. Keep every row that is already there, with its number and its Status. Never renumber an existing implementation checklist.
- **The developer changes a decision after its checklist exists.** The change goes through the spec, never into the checklist by hand: write it into the spec as the rule it sets, then re-run this skill on the spec. Rewrite the checklist that the changed text covers, in place — same file, same number, same tracker row — and run Step 5 on it. A checklist whose PR has not merged is rewritten in place, whatever its Status: a `Not started` one on `main`, one with a branch on that branch. Its ticked boxes stay as the builder left them, and each changed row is a new `[ ]` box. Only a checklist whose PR has merged keeps its text, and the change becomes a new checklist with the next number. A checklist edited outside this skill skipped Step 3 and Step 5: its new rows were never checked against the developer's answers and against the plan files, so a builder finds the gaps at build time and fills them itself.
- **A Step 5 check fails twice on the same file.** Stop and report the file, the failing check, and the fix you tried. A tracker with a wrong link or a wrong run command is worse than no tracker.

## Checklist formats

Step 4 writes every checklist to one of these three formats.

### TDD implementation checklist

The plan file of the backend build skill has the format of the `## Backend` section: how to fill it, and its template. The plan file of the frontend build skill has the format of the `## Frontend + Integration` section. Copy each template from its plan file.

### Step implementation checklist

How to write a step implementation checklist for work that only changes the code's structure, not what the software does. The `implement-steps` skill executes it in the /goal session, one step at a time.

#### How to fill it

- The `implement-steps` skill executes the checklist in the /goal session. It loads the rules skills of the `Domain` line in `## Scope`, and those skills govern the edits. The `implement-steps` skill also owns the baseline run, the review walk, and the push. Write only the work into `## Steps`: no load-a-skill step, no branch step, no baseline step.
- Copy the spec's wording verbatim. Do not invent labels or microcopy.
- Write each step as a mechanical rule, never a vague intention. A mechanical rule names the files and the exact change, so that two builders produce the same diff from it.
  - Write: "move `apps/web/lib/email/` to `packages/email/src/`, and change every `@/lib/email` import to `@repo/email`"
  - Not: "extract the email code into its own package"
- `## Done` lists verification from two sources only. Do not write your own verification.
  1. The standing checks that the plan file of the Domain names, run unchanged, green at the baseline counts. No other command is a standing check.
  2. Verification the spec states, copied word for word. If a needed proof is not in the spec, ask the developer; the developer writes the decision into the spec.
- `## Done` holds only what the builder can prove with output it can paste. A spec-stated check that only a human can perform goes under `## Manual verification` — the developer runs it, not the builder. Leave that section out when the spec states none.

#### Template

Copy the template below. Replace each `<placeholder>` with this implementation checklist's content. Save it as `docs/<project>/checklists/NN-<slug>.md`.

```markdown
# NN — <checklist name>

## Scope

<What this implementation checklist does.> Spec: `docs/<spec>.md`, section <section>.
Builds on: <earlier checklists, or none>.
Type: <Conventional Commits type>. Branch: `<type>/<slug>`.
Domain: <backend or frontend — picks the governing rubric and the review skill>.

## Steps

1. <one concrete, completable step>

## Manual verification

- <verification the spec states that only the developer can perform>

## Done

Tick each box when you paste its output.

- [ ] <standing check command> green at baseline counts, output pasted.
- [ ] <verification the spec states and the builder can prove, copied word for word>
- [ ] The domain's one review verdict pasted whole (the review skill that the plan file of the Domain names): its count lines and its fail lines.
- [ ] One commit, made after that review, fixes its `fail` lines, or the verdict has none. The review ran once; a second review is never run and never required.
- [ ] Tracker Status flipped to Done.
- [ ] PR open with its URL, opened as the `open-feature-pr` skill specifies, or the commit on main when the repo pushes straight to main.
```

## Tracker template

Copy the block below into `docs/<project>/tracker.md` and replace each `<placeholder>`.

````markdown
# <Project> — Tracker

Builders may edit only the Status and PR columns. Status is one of: Not started, In progress, Done.

| #   | Implementation checklist                  | Status      | PR  |
| --- | ----------------------------------------- | ----------- | --- |
| 01  | [<name>](checklists/01-<slug>.md)         | Not started | —   |

## Run commands

**01 — <name>**:

```
<the checklist's /goal run command, from Step 4 of the skill>
```
````