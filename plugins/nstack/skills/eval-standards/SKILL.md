---
name: eval-standards
description: Proves that a skill of this plugin works. For any skill, new, existing or changed, it shows how to prove that agents load it, that they load each skill it refers to, and that they do each thing it prescribes, and how to fix the skill when they do not. Use it each time you write, change or review a skill.
---

# Eval standards

For any skill, new, existing or changed: prove that agents load it, that they load each skill it refers to, and that they do each thing it prescribes. Fix the skill when they do not.

The method: give a new agent a task that needs the skill, 3 times. Then look at what the agent did.

The example below is the skill `trpc-backend-standards`, with the task "add a procedure that cancels an order".

## 1. Prove that agents load the skill

Find how the skill is loaded in real use.

| How the skill is loaded | How to prove it |
| --- | --- |
| The repo's `CLAUDE.md` tells the agent to load it (a standards skill, a recipe). | Give the task with no skill name in it. The agent must call the `Skill` tool for the skill. |
| A slash command starts it (a build skill, a review skill, the planner). | Give the slash command as the task. No check: the command itself loads the skill. |
| An agent file lists it under `skills:` (the two reviewers). | The agent makes no call that you can look for. Part 3 proves it: the reviewer finds a fault that only this skill describes. |

The check that the agent called the `Skill` tool:

```markdown
---
type: tool_used
tool: Skill
input_match: "trpc-backend-standards"
---
```

A skill must also stay loaded. Keep each `SKILL.md` below 500 lines and 15,000 characters: when Claude Code compacts a long session, it keeps only the first 5,000 tokens of a skill.

## 2. Prove that agents load each skill that it refers to

Read the skill, and list each skill that it tells the agent to load. Write one check for each name, the same check as in part 1.

- **A skill that it loads only for some tasks** (`state-machines`, each recipe). Give two tasks: one that needs the skill, where it must load, and one that does not need it, where it must not load. The check of the second task has `min: 0` and `max: 0` (no call), and `arm: both` (also in the runs with no plugin).
- **A file that it must read** (`plan.md`, `push.md`). The check is that the agent read the file: `tool: Read` and `input_match: "plan\\.md"`.

## 3. Prove that agents do each thing that it prescribes

Read the skill, and list each rule: each comment of an example, and each rule of its text. Write one check for each rule. The check looks at the code that the agent wrote for the task.

Example. The rule of the skill is "The composition root binds `write` to db.transaction, one time." Its check looks for that in the router file:

```markdown
---
type: regex
target: {source: file, path: features/orders/api/orders.router.ts}
pattern: "write\\s*:[\\s\\S]{0,120}\\.transaction\\("
---
The composition root binds `write` to db.transaction, one time.
```

- **A rule that forbids a thing** ("the service never throws an expected failure"). Add the line `match: not_contains`: the check then passes when the pattern is not in the file.
- **A rule that no text pattern can show** ("the email is sent after the transaction"). Use `type: llm` with `focus` in place of `target`. A model reads the file and answers the body of the check: one `PASS if …` sentence and one `FAIL if …` sentence.
- **A review skill.** The agent writes a report, not code. Give it a small repo that holds only the feature, with one planted fault for each rule. Each check looks in the report for one fault: the name of its file, and a word of the rule. The repo holds only the feature because `git diff` can fail inside a task (it does with Apple's git), and the reviewer then reads each file.

**A check can be wrong, so prove each check before you trust it.** Write the answer of the task yourself, two times: one correct version and one version that breaks each rule. Run the checks on the two versions. Each check must pass on the correct version and fail on the wrong version. For a review skill the two versions are two reports: a correct report, and `No problems.`

**Run the task with no plugin too.** When the agent obeys a rule with no plugin, the skill does not need the rule. A slash command does not exist with no plugin, so a build skill, a review skill and the planner run with the plugin only.

**What this method cannot prove.** A task runs in an empty folder with no installed app. So it cannot prove a rule that needs a real build: a flow in a browser, a screen against its design, the push hook, CI, "the test before its code", "one commit per task". Prove those in a real build of an app, and list them as `not tested` until then. A lint rule and a hook need no task: prove a lint rule with a bad sample and a good sample, and a hook with its test file.

## 4. Fix the skill when they do not

Write the result like this. `with` is the 3 runs with the plugin, and `without` the 3 runs with no plugin.

```
trpc-backend-standards, model <model>, <date>
load  trpc-backend-standards        with 3/3
rule  router-binds-write            with 3/3   without 0/3
rule  expected-failure-is-returned  with 2/3   without 0/3   open: <the cause>
not tested: <each rule that needs a real build>
```

| The result | The cause | The fix |
| --- | --- | --- |
| `load` below 3/3 | The agent did not load the skill. | Name the skill in a clear instruction (`Invoke with the Skill tool: …`), in the Load step of the skill that refers to it, or in `CLAUDE.md`. When no instruction names it, make its `description` say when to use it. |
| A rule at `with` 1/3 or 2/3 | The agent does not always obey the rule. | Make the rule more prominent: a comment of its own in the example, and stronger words ("never", "always"). When it fails again and code can check it, make it a lint rule or a hook. |
| A rule at `with` 0/3 | Most often the task does not say a thing that the check looks for, such as the path of a file. | Read what the agent did, then fix the task. |
| A rule at `with` 3/3 and `without` 3/3 | The agent does this with no skill. | Remove the rule from the skill. Keep the check. |

- After each fix, run the task again. After 3 rounds on one line, stop and report it as open.
- Never change a check or a task only to make a run pass.
- A skill works when each load and each rule has a line, and no line is open.

## The files and the commands

```
evals/<skill>/<case>/            ← one task and its checks
  prompt.md                      ← the task
  case.yaml                      ← schema_version, name, context.scaffold_script: fixture.sh
  fixture.sh                     ← source "$(dirname "$0")/base.sh"
  base.sh                        ← makes the repo that the task starts in
  graders/
    load-<skill>.md              ← one check for each load (parts 1 and 2)
    rule-<rule>.md               ← one check for each rule (part 3)
evals/<skill>/<case>-ref-good/   ← the correct version of the answer: its fixture.sh writes the files
evals/<skill>/<case>-ref-bad/    ← the wrong version of the answer
```

`prompt.md`:

```markdown
---
tags: [trpc-backend-standards]
allowed_tools: [Read, Glob, Grep, Skill]
max_turns: 40
timeout_seconds: 900
append_system_prompt: |
  The nstack plugin skills are the standard. Invoke them with the Skill tool
  before the work, and every change must follow their rules:

  - backend work: `nstack:trpc-backend-standards`, `nstack:trpc-backend-tests`
---
Add the procedure `orders.cancel` to `features/orders/api/orders.router.ts`. Its input is `{ orderId: string }`.

It cancels an order of the store and releases the stock of the order. An order that is not in the store is refused.

Put the service in `features/orders/api/cancel-order.service.ts`. Write no test and run no command.
```

- `append_system_prompt` holds the lines of the repo's `CLAUDE.md` that tell the agent to load the skills. A task does not read `CLAUDE.md`.
- The task names each file that a check looks at.
- The `prompt.md` of a `-ref-` folder has the tag `<skill>-ref` and `max_turns: 3`. Its task is `Reply with the one word: done.`, or for a review skill `Reply with exactly these lines:` and the report.

Run from the plugin directory, with the model that builds with the skill:

```bash
# Prove the checks: copy them into the correct and the wrong version, then run the two.
for answer in evals/<skill>/*-ref-good evals/<skill>/*-ref-bad; do
  rm -rf "$answer/graders"; mkdir "$answer/graders"; cp "${answer%-ref-*}"/graders/rule-*.md "$answer/graders/"
done
claude plugin eval . --tag <skill>-ref --ablation none --runs 1 --scaffold --trust-plugin --no-publish

# Run the task: 3 times with the plugin and 3 times with no plugin.
claude plugin eval . --tag <skill> --scaffold --allow-tools Write Edit --model <model> --judge-model sonnet --trust-plugin --no-publish -j 6
```

- A build skill, a review skill and the planner: add `--ablation none`, which runs with the plugin only. A review skill needs no `--allow-tools`.
- Add `--keep-temp` to keep the log of what the agent did (`out/trace.jsonl`).
