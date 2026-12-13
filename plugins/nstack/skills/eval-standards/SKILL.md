---
name: eval-standards
description: Tests a skill of this plugin with `claude plugin eval`. The test proves three things. The skill loads. Each skill that it names loads too. The agent obeys each rule of the skill. Use it after each change to a skill, an agent file, a hook or a lint rule, and before the push.
---

# Eval standards

To test a skill, give a new agent a task. Then check two things: the agent loaded the skill, and its code obeys each rule of the skill.

## One test, from start to finish

The skill under test is `trpc-backend-standards`.

**1. The task.** `prompt.md` states what the agent must build.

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

- The task does not name the skill. The agent must find it, as in a real repo.
- The `append_system_prompt` lines are a copy from the repo's `CLAUDE.md`. A test does not read `CLAUDE.md`.
- The task names each file that a check reads. An agent never fails on a thing that the task did not say.

**2. The checks.** Each check is one file in `graders/`. It passes or it fails.

`load-trpc-backend-standards.md`: the agent loaded the skill.

```markdown
---
type: tool_used
tool: Skill
input_match: "trpc-backend-standards"
---
```

`rule-router-binds-write.md`: the code obeys one rule of the skill.

```markdown
---
type: regex
target: {source: file, path: features/orders/api/orders.router.ts}
pattern: "write\\s*:[\\s\\S]{0,120}\\.transaction\\("
---
The composition root binds `write` to db.transaction, one time.
```

- One rule has one check. Its last line quotes the rule from the skill.
- For a rule that forbids a thing ("the service never throws an expected failure"), add the line `match: not_contains`. The check then passes when the pattern is not in the file.
- The pattern accepts each correct way to write the rule, not only the way of the skill's example.
- Use `type: regex` when a text pattern can show the rule: it gives the same answer on each run. When no pattern can ("the email is sent after the transaction"), use `type: llm` with `focus` in place of `target`: a model reads the file, and the body of the check is one `PASS if …` sentence and one `FAIL if …` sentence.

**3. Prove the checks.** Two more folders hold an answer in place of a real task. `-ref-good` holds a correct answer, and `-ref-bad` a wrong answer. Each `rule-` check must pass on the correct answer and fail on the wrong answer.

**4. Run the test** 3 times with the plugin and 3 times with no plugin.

**5. Read the result**, and write it like this:

```
trpc-backend-standards, model <model>, <date>
load  trpc-backend-standards        with 3/3
rule  router-binds-write            with 3/3   without 0/3
rule  expected-failure-is-returned  with 2/3   without 0/3   open: <the cause>
not tested: <each rule that needs a real build>
```

| The line shows | It means | Do this |
| --- | --- | --- |
| with 3/3, without 0/3 | The agent obeys the rule only with the skill. | Nothing. |
| with 3/3, without 3/3 | The agent does this with no skill. | Remove the rule from the skill. Keep the check. |
| with 1/3 or 2/3 | The agent does not always obey the rule. | Give the rule a comment of its own in the example, higher in the skill. If it fails again and code can check it, make it a lint rule or a hook. |
| with 0/3 | Most often the task does not say a thing that the check reads. | Read the log of the run, then fix the task. |
| `load` below 3/3 | The agent did not load the skill. | Name the skill in an instruction (`Invoke with the Skill tool: …`), in the Load step or in `CLAUDE.md`. |
| A check fails on the correct answer, or passes on the wrong answer | The check is wrong. | Fix the check. |

- After each fix, run the test again. After 3 rounds on one check, stop and report it as open.
- Never change a check or a task to make a run pass.
- A skill "works" only when each rule has a line and no line is open.

## What changes for other skills

| The skill | The test |
| --- | --- |
| A build skill, a review skill, the planner | The task is its slash command. It gets no `load-` check: a slash command loads a skill with no `Skill` call. |
| A skill that names other skills (a Load step, the recipe catalog) | One `load-` check for each named skill. |
| A skill that loads only for some tasks (`state-machines`) | A second test where it must not load. Its check has `min: 0`, `max: 0` and `arm: both`. |
| A skill invoked with `plan` or `push` | A check that the agent read that file: `tool_used` with `tool: Read` and `input_match: "plan\\.md"`. |
| A review skill | The setup holds a diff with one planted fault for each rule. One check for each fault: the report names it. This also proves the skills that the reviewer preloads, which leave no `Skill` call. |
| A lint rule | No test run. A bad sample and a good sample with oxlint. |
| A hook | No test run. Its own test file (`node --test`). |

A test cannot check a rule that needs a real build: a flow in a browser, a screen against its design, the push hook, CI, "the test before its code", "one commit per task". A test starts in an empty folder with no installed app. List each such rule under `not tested`.

Each `SKILL.md` stays below 500 lines and 15,000 characters. After a compaction, Claude Code keeps only the first 5,000 tokens of a skill.

## Files and commands

```
evals/<skill>/<case>/
  base.sh             ← makes the repo that the task starts in
  fixture.sh          ← source "$(dirname "$0")/base.sh"
  case.yaml           ← schema_version, name, context.scaffold_script: fixture.sh
  prompt.md
  graders/
    load-<skill>.md
    rule-<rule>.md
evals/<skill>/<case>-ref-good/   ← fixture.sh sources ../<case>/base.sh, then writes the correct files
evals/<skill>/<case>-ref-bad/    ← the same, with files that break each rule
```

The `prompt.md` of a `-ref-` folder has the tag `<skill>-ref`, `max_turns: 3` and the task `Reply with the one word: done.`

Run from the plugin directory, with the model that builds with the skill:

```bash
# Step 3: copy the rule checks into the two answer folders, then run them.
for answer in evals/<skill>/*-ref-good evals/<skill>/*-ref-bad; do
  rm -rf "$answer/graders"; mkdir "$answer/graders"; cp "${answer%-ref-*}"/graders/rule-*.md "$answer/graders/"
done
claude plugin eval . --tag <skill>-ref --ablation none --runs 1 --scaffold --trust-plugin --no-publish

# Step 4: 3 runs with the plugin and 3 with no plugin.
claude plugin eval . --tag <skill> --scaffold --allow-tools Write Edit --model <model> --judge-model sonnet --trust-plugin --no-publish -j 6
```

- Add `--allow-tools` for each other tool that a test needs, such as `"Bash(git *)"` for a review.
- Add `--keep-temp` to keep the log of each run (`out/trace.jsonl`).
