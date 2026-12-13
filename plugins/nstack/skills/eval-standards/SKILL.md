---
name: eval-standards
description: Proves that a skill of this plugin works. For any skill, new, existing or changed, it shows how to prove that agents load it, that they load each skill it refers to, and that they do each thing it prescribes, and how to fix the skill when they do not. Use it each time you write, change or review a skill.
---

# Eval standards

For any skill, new, existing or changed: prove that agents load it, that they load each skill it refers to, and that they do each thing it prescribes. Fix the skill when they do not.

The method: give a new agent a task that needs the skill, 3 times with the plugin and 3 times with no plugin. Each check is one file that passes or fails on what the agent did.

The examples test the skill `trpc-backend-standards`. Each comment is a rule.

## The task

`evals/trpc-backend-standards/cancel-order/prompt.md`:

```markdown
---
tags: [trpc-backend-standards]
allowed_tools: [Read, Glob, Grep, Skill]
max_turns: 40
timeout_seconds: 900
# A task does not read CLAUDE.md. These are the lines of the repo's CLAUDE.md that tell the agent to load the skills.
append_system_prompt: |
  The nstack plugin skills are the standard. Invoke them with the Skill tool
  before the work, and every change must follow their rules:

  - backend work: `nstack:trpc-backend-standards`, `nstack:trpc-backend-tests`
---
Add the procedure `orders.cancel` to `features/orders/api/orders.router.ts`. Its input is `{ orderId: string }`.

It cancels an order of the store and releases the stock of the order. An order that is not in the store is refused.

Put the service in `features/orders/api/cancel-order.service.ts`. Write no test and run no command.
```

- The task does not name the skill: the agent must load it as in a real repo.
- The task names each file that a check reads.
- A build skill, a review skill and the planner: the task is the slash command, such as `/nstack:review-backend-feature <checklist> <branch>`.

## 1. Agents load the skill

`graders/load-trpc-backend-standards.md`:

```markdown
---
# Passes when the agent called the Skill tool for this skill.
type: tool_used
tool: Skill
input_match: "trpc-backend-standards"
---
```

Two kinds of skill get no such check, because the agent makes no `Skill` call for them:

- A skill that a slash command starts. The command loads it.
- A skill in the `skills:` list of an agent file (the two reviewers). A `rule-` check of part 3 proves it.

Keep each `SKILL.md` below 500 lines and 15,000 characters: when Claude Code compacts a long session, it keeps only the first 5,000 tokens of a skill.

## 2. Agents load each skill that it refers to

`graders/load-web-structure.md`:

```markdown
---
# One check for each skill that the skill tells the agent to load.
type: tool_used
tool: Skill
input_match: "web-structure"
---
```

`graders/load-plan.md`:

```markdown
---
# A file that the skill tells the agent to read (plan.md, push.md).
type: tool_used
tool: Read
input_match: "plan\\.md"
---
```

`graders/load-state-machines.md`, in a second task that does not need the skill:

```markdown
---
# A skill that loads only for some tasks gets two tasks: one where it must load, and this one, where it must not.
type: tool_used
tool: Skill
input_match: "state-machines"
min: 0
max: 0      # no call
arm: both   # also in the runs with no plugin
---
```

## 3. Agents do each thing that it prescribes

One check for each rule of the skill: each comment of its examples, and each rule of its text. The last line of a check quotes its rule.

`graders/rule-router-binds-write.md`:

```markdown
---
# The check reads the code that the agent wrote.
type: regex
target: {source: file, path: features/orders/api/orders.router.ts}
# The pattern accepts each correct way to write the rule, not only the way of the skill's example.
pattern: "write\\s*:[\\s\\S]{0,120}\\.transaction\\("
---
The composition root binds `write` to db.transaction, one time.
```

`graders/rule-service-throws-no-expected-failure.md`:

```markdown
---
type: regex
target: {source: file, path: features/orders/api/cancel-order.service.ts}
pattern: "throw\\s+new\\s+\\w*Error"
# A rule that forbids a thing: the check passes when the pattern is not in the file.
match: not_contains
---
An expected failure is a returned value, never a throw.
```

`graders/rule-email-is-sent-after-the-transaction.md`:

```markdown
---
# A rule that no text pattern can show: a model reads the file and answers PASS or FAIL.
type: llm
focus: {source: file, path: features/orders/api/cancel-order.service.ts}
---
PASS if the service sends the email after the call to `write` returns.
FAIL if the service sends the email inside the function that it passes to `write`.
```

A review skill writes a report, not code. Its task starts in a small repo that holds only the feature, with one planted fault for each rule:

The planted fault: the repo has `features/orders/cancel-order.service.ts`, outside `api/`. `graders/rule-service-file-is-under-api.md`:

```markdown
---
# With no target, the check reads the report. It looks for the file of the fault and a word of the rule on one line.
type: regex
pattern: "features/orders/cancel-order\\.service\\.ts[^\\n]*(api/|folder|move|place)"
flags: i
---
web-structure: `<concern>.service.ts` is in `api/`.
```

### Prove each check before the task runs

A check can be wrong. Write the answer of the task yourself, two times, and run the checks on the two:

```
evals/trpc-backend-standards/cancel-order-ref-good/   ← its fixture.sh writes correct files
evals/trpc-backend-standards/cancel-order-ref-bad/    ← its fixture.sh writes files that break each rule

✓ cancel-order-ref-good  score 1.00   ← each check passes on the correct files
✗ cancel-order-ref-bad   score 0.00   ← each check fails on the wrong files
```

A check that fails on the correct files, or passes on the wrong files, is wrong: fix the check. For a review skill the two answers are two reports: a correct report, and `No problems.`

## 4. Fix the skill when they do not

The result, with the fix for each kind of line:

```
trpc-backend-standards, model <model>, <date>
load  trpc-backend-standards        with 3/3
rule  router-binds-write            with 3/3   without 0/3   ← the skill works for this rule
rule  service-takes-write           with 3/3   without 3/3   ← the agent does it with no skill: remove the rule from the skill, keep the check
rule  expected-failure-is-returned  with 2/3   without 0/3   ← not always obeyed: give the rule a comment of its own in the example, with "never" or "always"
rule  router-hands-failure-through  with 0/3   without 0/3   ← most often the task does not name a thing that the check reads: read what the agent did, fix the task
load  web-structure                 with 1/3                 ← name the skill in an instruction: "Invoke with the Skill tool: web-structure"
not tested: <each rule that needs a real build>
```

- `with` is the 3 runs with the plugin, and `without` the 3 runs with no plugin. A slash command does not exist with no plugin, so its lines have `with` only.
- A rule that fails again after its fix, and that code can check, becomes a lint rule or a hook.
- After each fix, run the task again. After 3 rounds on one line, stop and report the line as open.
- Never change a check or a task only to make a run pass.
- A skill works when each load and each rule has a line, and no line is open.

## What a task cannot prove

| The rule | Its proof |
| --- | --- |
| A rule that needs a real build: a flow in a browser, a screen against its design, the push hook, CI, "the test before its code", "one commit per task" | A real build of an app. Until then, list it under `not tested`. |
| A lint rule | A bad sample and a good sample with oxlint. |
| A hook | Its test file (`node --test`). |

## The files and the commands

```
evals/<skill>/<case>/
  prompt.md                      ← the task
  case.yaml                      ← schema_version, name, context.scaffold_script: fixture.sh
  fixture.sh                     ← source "$(dirname "$0")/base.sh"
  base.sh                        ← makes the repo that the task starts in
  graders/
    load-<skill>.md
    rule-<rule>.md
evals/<skill>/<case>-ref-good/   ← prompt.md, case.yaml, and a fixture.sh that sources ../<case>/base.sh and writes the correct files
evals/<skill>/<case>-ref-bad/    ← the same, with the wrong files
```

`evals/<skill>/<case>-ref-good/prompt.md`:

```markdown
---
tags: [<skill>-ref]
max_turns: 3
---
Reply with the one word: done.
```

For a review skill, the `-ref-` task is `Reply with exactly these lines:` and the report, and it needs no `fixture.sh`.

Run from the plugin directory, with the model that builds with the skill:

```bash
# Prove the checks: copy them into the two answers, then run the two.
for answer in evals/<skill>/*-ref-good evals/<skill>/*-ref-bad; do
  rm -rf "$answer/graders"; mkdir "$answer/graders"; cp "${answer%-ref-*}"/graders/rule-*.md "$answer/graders/"
done
claude plugin eval . --tag <skill>-ref --ablation none --runs 1 --scaffold --trust-plugin --no-publish

# Run the task: 3 times with the plugin and 3 times with no plugin.
claude plugin eval . --tag <skill> --scaffold --allow-tools Write Edit --model <model> --judge-model sonnet --trust-plugin --no-publish -j 6

# A build skill, a review skill, the planner: with the plugin only. A review skill needs no --allow-tools.
claude plugin eval . --tag <skill> --scaffold --ablation none --model <model> --trust-plugin --no-publish

# Add --keep-temp to keep the log of what the agent did (out/trace.jsonl).
```
