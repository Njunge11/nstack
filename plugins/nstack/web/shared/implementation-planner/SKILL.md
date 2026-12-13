---
name: implementation-planner
description: Converts a spec doc into a tracker and implementation checklists. Each implementation checklist is one slice, shipped as one PR or one push to main, and holds the tasks that implement it. The tracker lists every implementation checklist with its status and its /goal run command. Work that changes what the software does gets a TDD implementation checklist, which a builder implements with the build skills of the repo. Work that only changes the code's structure gets a step implementation checklist, which the implement-steps skill executes step by step. The skill audits the repo first, and asks the developer when the spec leaves a decision open. Use when the developer runs /nstack:implementation-planner with a doc path, or asks to plan a spec's implementation, to split a spec doc into checklists or PRs, or to write a spec's project tracker.
---

# Implementation planner

Turn the spec at `$ARGUMENTS` into implementation checklists and a tracker. Write documents only: no code, no tests, no branches, and never run a checklist.

## Load the plan files

`CLAUDE.md` at the repo root has a line that starts with `Build skills:`. It names the backend build skill, then the frontend build skill. Invoke each one with the Skill tool, with the argument `plan`: each gives its plan file. The plan files hold each part that differs between stacks: the baseline of the repo, the test skills, the format of a checklist section, the designs, and the facts of a step checklist. This skill names no stack and no skill of a stack. When `CLAUDE.md` has no `Build skills:` line, stop and report it: this skill does not guess the build skills.

Before you write the first section of a domain, invoke the test skills that the plan file of that domain names. Each task must be one that a test of those skills can prove.

## Read the spec and the repo

Read the whole spec. Check the baseline of the repo as the plan file states. Write the Done items in the form that `CLAUDE.md` sets: the straight-to-main form when work goes straight to main, the PR form otherwise.

Then read the code for what exists, what must be added and what must change. Every fact about the repo in a checklist comes from this session's reading, never from memory: a builder trusts the checklist.

## Gaps go to the developer

Two kinds of gap stop the work: the spec leaves open a detail that a checklist needs, or the repo shows that the spec is wrong. Ask the developer, and never design the answer yourself. A detail that a skill of the repo decides (where a search runs, which layer owns a query) is not a gap: the checklist follows the skill.

Write each answer into the spec as the rule it sets, in the spec's own words: the spec holds rules, never a quote of the developer or a note that the developer was asked. A rule with no answer from the developer in this session is not a resolution: leave it out and report the gap as open. When the developer does not resolve a gap, stop and report it: a checklist over a gap makes the builder guess. The last message lists each resolution: the rule, and the developer's answer that set it.

## Split the work into checklists

One checklist is one slice, shipped as one PR or one push to main: the smallest change a person can verify on the running app. A slice carries everything that outcome needs: the backend, the frontend, and any migration, agent tool, machine, hook or seed between them. A backend change that no screen shows belongs in the slice that shows it. Order the checklists so that each depends only on earlier ones.

A checklist holds at most 15 tasks, its `## Backend` and `## Frontend + Integration` sections together; test lines do not count. A builder compacts about every 15 commits (measured: slices of 13 and 14 commits took 81 and 170 min; one of 45 commits took 361 min with 7 compactions). Split a larger slice into two checklists at a point where the first is still verifiable on the running app. When no such point exists, keep it whole and write the task count in its tracker row.

One question picks the kind of checklist: **does the work change what the software does?**

- **Yes.** Write a TDD checklist. Each section follows the format of its plan file: `## Backend` from the backend build skill, `## Frontend + Integration` from the frontend build skill. A slice in both domains holds both sections in one file, backend first, with one `## Done` at the end that merges the two templates' items. A checklist with only a `## Backend` section has a `## Manual verification` section with at least one step. When designs come with the spec, list each design of the slice as the frontend plan file states.
- **No, only the structure changes.** Write a step checklist, in the format below, with a `Domain` line.
- **Both.** Split it into a TDD checklist and a step checklist. When the answer is unclear, ask the developer.

The `## Done` of a TDD checklist holds the items of its plan files, then these items:

```markdown
- [ ] The pushed commit's CI run is `success`: it runs the full backend suite.
- [ ] `git log` shows one commit per task.
- [ ] <verification the spec states that a command can prove>
- [ ] The one review of each domain ran (the review skill of its build skill), and its fix commit exists, or it found nothing.
- [ ] Tracker Status is Done.
- [ ] The PR is open, as `open-feature-pr` says, or the commit is on main.
```

Give each checklist its Conventional Commits type (`feat`, `fix`, `chore`, `refactor`, …): it names the branch and the PR title.

Save each checklist in the folder of its feature, as `<target>/features/<feature>/checklists/NN-<slug>.md`: `<target>` is the app or package the checklist targets (`apps/admin`, `packages/services`). `NN` is the build order across the whole project. Save the tracker as `docs/<project>/tracker.md` from the template below.

## The files are right when

- Each checklist meets the rules of its plan file, and each heading and label comes from its template, never from an older document in the repo.
- The tracker has one row per checklist file, each with a working link, and one run command whose path is the checklist's real path. The numbers agree across the table, the file names and the run commands, and no two checklists share a number.
- Every box is `[ ]`: the builder ticks boxes. Each checklist of this run has Status `Not started`; a row that was there before keeps its Status.
- No two `## Done` items prove the same thing.

## Run commands

Each checklist's `/goal` command is its first part below, followed by the common ending. `<backend build skill>` and `<frontend build skill>` are the two names of the `Build skills:` line.

- Both sections: `/goal the <backend build skill> skill was run on <target>/features/<feature>/checklists/NN-<slug>.md for its Backend section, then the <frontend build skill> skill was run on the same checklist for its Frontend + Integration section, and every item in its Done section is ticked.`
- Only `## Backend`: `/goal the <backend build skill> skill was run on <target>/features/<feature>/checklists/NN-<slug>.md and every item in its Done section is ticked.`
- Only `## Frontend + Integration`: `/goal the <frontend build skill> skill was run on <target>/features/<feature>/checklists/NN-<slug>.md and every item in its Done section is ticked.`
- A step checklist: `/goal the implement-steps skill was run on <target>/features/<feature>/checklists/NN-<slug>.md and every step in it is executed and every Done item in it is ticked.`

The common ending, after one space:

```
Every step under Manual verification is the developer's check and never holds the goal open. The review verdict is the last review run's verdict. When a skill tells the builder to stop, and the builder gave the stop message of that skill, the goal is impossible in this session: only the developer can do what the message names.
```

## When the tracker or a decision changes

- **The tracker exists.** Add this run's rows and run commands. Keep every row with its number and Status, and never renumber a checklist: run commands and branches name the number.
- **The developer changes a decision after its checklist exists.** The change goes into the spec as the rule it sets, then this skill runs again on the spec: a checklist edited by hand skips the gap check. Rewrite the affected checklist in place (same file, number and row) while its work is not merged; its ticked boxes stay, and each changed row is a new `[ ]` box. A checklist whose work is merged keeps its text, and the change becomes a new checklist with the next number.

## Step checklist format

`implement-steps` executes a step checklist. It loads the rules skills of the `Domain`, records the baseline, runs the review and pushes, so `## Steps` holds only the work: no load-a-skill step, no branch step, no baseline step.

- Copy the spec's wording verbatim. Invent no label or microcopy.
- Write each step as a mechanical rule that names the files and the exact change, so two builders produce the same diff: "move `apps/web/lib/email/` to `packages/email/src/`, and change every `@/lib/email` import to `@repo/email`", not "extract the email code into its own package".
- `## Done` lists two kinds of item only: the standing checks that the plan file of the Domain names, green at the baseline counts; and verification the spec states, copied word for word. When a needed proof is not in the spec, ask the developer. A check that only a person can perform goes under `## Manual verification`; leave that section out when the spec states none.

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

- [ ] <standing check command> green at baseline counts.
- [ ] <verification the spec states and the builder can prove, copied word for word>
- [ ] The domain's one review ran (the review skill that the plan file of the Domain names): one commit, made after it, fixes its `fail` lines, or the verdict has none. A second review is never run and never required.
- [ ] Tracker Status flipped to Done.
- [ ] PR open with its URL, opened as the `open-feature-pr` skill specifies, or the commit on main when the repo pushes straight to main.
```

## Tracker template

````markdown
# <Project> — Tracker

Builders may edit only the Status and PR columns. Status is one of: Not started, In progress, Done.

| #   | Implementation checklist                  | Status      | PR  |
| --- | ----------------------------------------- | ----------- | --- |
| 01  | [<name>](../../<target>/features/<feature>/checklists/01-<slug>.md)         | Not started | —   |

## Run commands

**01 — <name>**:

```
<the checklist's /goal run command>
```
````
