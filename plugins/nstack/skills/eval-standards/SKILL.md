---
name: eval-standards
description: Tests a skill of this plugin with `claude plugin eval`. The test proves three things. The skill loads. Each skill that it names loads too. The agent obeys each rule of the skill. Use it after each change to a skill, an agent file, a hook or a lint rule, and before the push.
---

# Eval standards

A change to the plugin is done when its checks pass. A skill with no passed check is text that nobody proved.

## Words

- **Case**: one test. It is a folder with a task for the agent and its graders.
- **Run**: one new agent that does the task of a case.
- **Trace**: the log of a run: each tool call of the agent, in order.
- **Grader**: one automatic check on a finished run. It is a small file. It looks at one thing (the trace, the last message of the agent, or a file that the agent wrote) and it passes or fails. Example: "the file `orders.router.ts` contains `orThrow(`".

## The check for each thing

| The thing | Its check |
| --- | --- |
| A `SKILL.md` | Fewer than 500 lines and fewer than 15,000 characters. After a compaction, Claude Code keeps only the first 5,000 tokens of a skill. |
| A lint rule | A bad sample and a good sample with oxlint. No eval case. |
| A hook | Its own test file (`node --test`). No eval case. |
| A skill that a slash command starts | No grader. The harness loads it, and the trace has no `Skill` call for it. |
| A skill that a request, `CLAUDE.md` or a second skill names | A `load-` grader (`tool_used: Skill`). It also counts a call inside a subagent. |
| A skill invoked with an argument (`plan`, `push`) | A `load-` grader with `tool_used: Read` on the file of the argument. |
| A load with a condition | Two cases: one where it must load, and one where it must not (`min: 0`, `max: 0`, `arm: both`). |
| A skill in the `skills:` list of an agent file | No grader on the trace: the trace holds no call and no text of that skill. The proof is a result that needs a rule of that skill. |
| A rule about the code | One `rule-` grader on the file that the agent wrote. |
| A rule of a review skill | One planted fault for each rule in the diff of the fixture, and one `rule-` grader for each fault on the report. |
| A rule about the order of the work (the test before the code, one commit per task) | A grader on the trace. `tool_order` passes when one tool call comes before a second one: the test file is written before the code file. `tool_used` with `min` and `max` counts a tool call: 3 tasks give 3 `git commit` calls. Each other rule is checked on the code that the agent wrote, never on the trace. |
| A rule that only the repo's `CLAUDE.md` holds | In a real repo, Claude Code reads `CLAUDE.md` at the start of a session. A run reads no `CLAUDE.md`. So the case copies those lines of `CLAUDE.md` into the field `append_system_prompt` of its `prompt.md`: the agent of the run gets that text at its start. |
| A rule that only shows in a running app: a flow passes in a browser, a built screen looks like its design, the push hook runs the flows, CI is green | A run cannot check it. A run starts in an empty folder, its setup script has 120 seconds, and its commands have no network by default. So it has no installed app, no browser and no database. These rules are checked when a person builds a real app with the plugin. The report names each of them under "not tested by an eval", so nobody reads them as tested. |

## Steps

1. **List.** Write one line for each load and each rule of the skill (each comment of an example, each rule of its text), with its check from the table.
   Done when: each line names its case and its grader, or says "not tested by an eval".
2. **Write the cases**, as few as cover the list. Each case has two answer cases: `-ref-good` holds a correct answer, and `-ref-bad` an answer that breaks each rule.
   Done when: each `rule-` grader quotes its rule in its body.
3. **Prove the graders.** Copy the `rule-` graders into the two answer cases, and run them.
   Done when: each grader passes on `-ref-good` and fails on `-ref-bad`.
4. **Run** the cases: 3 runs with the plugin and 3 runs with no plugin.
5. **Fix** each failure, with the table below. Then run that case again.
   Done when: each grader passes in 3 of 3 runs with the plugin. After 3 rounds on one grader, go on and report it as open.
6. **Report**, in the format below.

## A case

```
evals/<skill>/<case>/
  base.sh             ← makes the repo that the task starts in; the answer cases use it too
  fixture.sh          ← source "$(dirname "$0")/base.sh"
  case.yaml           ← schema_version, name, context.scaffold_script: fixture.sh
  prompt.md
  graders/
    load-<skill>.md   ← one for each load
    rule-<rule>.md    ← one for each rule
evals/<skill>/<case>-ref-good/   ← fixture.sh sources ../<case>/base.sh, then writes the correct files
evals/<skill>/<case>-ref-bad/    ← the same, with files that break each rule
```

`prompt.md` of a case:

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

- **The prompt is the real request.** For a standards skill or a recipe: the words of a developer, with no skill name. For a build skill, a review skill or the planner: its slash command, as the tracker gives it.
- **`append_system_prompt`** is the "Conventions and layout" lines of the scaffolded `CLAUDE.md` that the task needs. A real repo has that file, and a run loads none.
- **The task states each thing that a grader checks**: each path and each name. An agent never fails on a thing that the task did not say.
- **An answer case** has the tag `<skill>-ref`, `max_turns: 3` and the prompt `Reply with the one word: done.`

## The graders

`graders/load-trpc-backend-standards.md`:

```markdown
---
type: tool_used
tool: Skill
input_match: "trpc-backend-standards"
---
```

`graders/rule-router-binds-write.md`:

```markdown
---
type: regex
target: {source: file, path: features/orders/api/orders.router.ts}
pattern: "write\\s*:[\\s\\S]{0,120}\\.transaction\\("
---
The composition root binds `write` to db.transaction, one time.
```

- One rule has one grader, on the file. Never an `llm` grader on a file.
- A rule that forbids a thing has `match: not_contains`.
- A pattern accepts each correct way to write the rule, not only the way of the skill's example.
- An `llm` grader reads only the last message. Its body is one `PASS if …` sentence and one `FAIL if …` sentence.
- The `graders` folder of an answer case is a copy, never a symbolic link: the tool refuses a link.

## The run

Run from the plugin directory, with the model that builds with the skill.

```bash
# The answer cases: copy the rule graders, then prove them.
for answer in evals/<skill>/*-ref-good evals/<skill>/*-ref-bad; do
  rm -rf "$answer/graders"; mkdir "$answer/graders"; cp "${answer%-ref-*}"/graders/rule-*.md "$answer/graders/"
done
claude plugin eval . --tag <skill>-ref --ablation none --runs 1 --scaffold --trust-plugin --no-publish

# The cases: 3 runs for each arm.
claude plugin eval . --tag <skill> --scaffold --allow-tools Write Edit --model <model> --judge-model sonnet --trust-plugin --no-publish -j 6
```

- Add `--allow-tools` for each other tool that a case needs, such as `"Bash(git *)"` for a review.
- Add `--keep-temp` to read the trace of a run (`out/trace.jsonl`).

## A failure and its fix

| The failure | The fix |
| --- | --- |
| A grader fails on `-ref-good`, or passes on `-ref-bad` | The grader is wrong. Fix the grader. |
| A grader fails in each run with the plugin | Read the trace first. Most often the task does not say a thing that the grader checks: fix the task. |
| A `load-` grader fails | Write the load as an instruction that names the skill (`Invoke with the Skill tool: …`), in the Load step or in `CLAUDE.md`. For a skill that a plain request must start, change its `description`. |
| A `rule-` grader fails and its skill was loaded | Give the rule a comment of its own, at the line of the example where the code is, and move it up in the skill. |
| The same rule fails again, and code can check it | Make it a lint rule or a hook, and remove it from the skill. |
| A `rule-` grader passes in each run with no plugin | The agent does this with no skill. Remove the text of the rule from the skill, and keep the grader. |

Never change a grader, a prompt or a fixture to make a run pass. Change one only when the answer cases or the trace prove that it is wrong.

## The report

```
<skill>, model <model>, <date>
load  trpc-backend-standards            with 3/3
rule  router-binds-write                with 3/3   without 0/3
rule  expected-failure-is-returned      with 2/3   without 0/3   open: <the cause from the trace>
not tested by an eval: <each rule that needs a real build>
```

Never write "the skill works" when a line is open or a rule has no line.
