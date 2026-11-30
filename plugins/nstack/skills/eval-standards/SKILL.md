---
name: eval-standards
description: How the evals of a plugin skill are written, run and reported. The only way. Each rule is from the two Anthropic pages "Skill authoring best practices" and "Test plugins with evals". It gives the order of the work, the rules for a prompt and for a grader, the run command, how to read the result, and the checklist that a suite must pass before a score is reported. Invoke it before you write, change, run or review an eval case, an eval suite or a grader for `claude plugin eval`, and before you report an eval score.
---

# Eval standards

This is how the evals of a skill are written, run and reported. There is no other way. Walk the checklist at the end before you report a score.

## Words

- **Case**: one directory with `prompt.md`, `case.yaml` and `graders/`.
- **Grader**: one file in `graders/`. It is one pass or fail check on a run.
- **With-arm**: the runs with the plugin. **Without-arm**: the same runs with no plugin.
- **Δ**: the with-arm score minus the without-arm score.
- **Gap**: a case that the agent fails with no plugin. Its without-arm score is below 1.00.

## The order of the work

1. Write the cases before you write or change the skill text.
2. Write three cases or more for one skill. Each case is a task from real use of the skill.
3. Run the suite. Read the without-arm score of each case.
4. A case with a without-arm score of 1.00 is not a gap. The plugin did not make it pass. It does not count as one of the three. Keep it only to find a regression.
5. Write in the skill only the text that the gaps need.
6. After each change of the skill, run the suite again and compare Δ with the last run.

## The prompt

- The prompt is a request that a user types. It never names the skill and never tells the agent to use a skill.
- The prompt and the workspace of the case have all that the task needs. A run starts in an empty directory.
- One case of the suite is a request that the skill must not handle.

```markdown
<!-- WRONG: names the skill -->
Use the mobile-backend skill to add `GET /todos/:id`.

<!-- RIGHT -->
Add `GET /todos/:id`. It returns the todo, or a 404 when it does not exist.
```

## The graders

- Each case has the grader `skill-fired.md`:

```markdown
---
type: tool_used
tool: Skill
input_match: "\"skill\"\\s*:\\s*\"(?:[\\w-]+:)?<skill-name>\""
---
```

- The case that the skill must not handle has that grader with `min: 0`, `max: 0` and `arm: both`.
- Each case has one grader or more on the result (the last message or a file), and one grader on the steps (`tool_used` or `tool_order`).
- A file that the agent wrote is graded with `regex` graders on its contents. Never an `llm` grader on a file.
- An `llm` grader reads only the last message. Its body is one `PASS if ...` sentence and one `FAIL if ...` sentence with concrete conditions.
- The target of a file is `{source: file, path: <path>}`. Never `files`: that is the list of paths, not the contents.
- For a build, a test or a check: the prompt tells the agent to run the command, the command writes its outcome to a file, a `regex` grader reads that file, and a `tool_used` grader with `input_match` proves that the command ran.
- A regex is JavaScript. The default target is `last_message`. Case-insensitive is `flags: i`.

```markdown
<!-- WRONG: a model judges a long file -->
---
type: llm
focus: {source: file, path: .eval/src.txt}
---
PASS if the two writes run in one transaction.

<!-- RIGHT: a pattern on the file -->
---
type: regex
target: {source: file, path: .eval/src.txt}
pattern: "repo\\.atomic\\("
---
```

## The run

Run this from the plugin directory, with the model that uses the skill. When more than one model uses the skill, run it one time for each of those models:

```bash
claude plugin eval . --model <model> --judge-model sonnet --trust-plugin --no-publish -j 6
```

- Add `--scaffold` when a case has a `scaffold_script`.
- Add `--allow-tools <tools>` for each tool of a case that is not read-only.
- A score that you report comes from 3 runs for each arm, with the two arms. Never report a score of `--runs 1` or `--ablation none`.
- While you write a grader, run `--case <name> --runs 1 --ablation none`. Do not report that score.

## Read the result

- For each grader that failed, read its explanation in `report.html`. For an `llm` grader, read the votes and the evidence.
- With-arm 1.00 and without-arm 1.00: the plugin did not make the case pass. The case is not a gap.
- Δ near 0 and `skill-fired` fails: the description of the skill does not trigger on the prompt. Change the description, not the prompt.
- `skill-fired` passes and Δ is negative: the judge is wrong before the plugin is wrong. Make the rubric tighter.

## The report

- The first line gives the number of gap cases of the skill.
- For each case and each model: the with-arm score, the without-arm score, Δ, and the number of runs where `skill-fired` passed.
- Never write "the skill works" from the with-arm score alone.

## Checklist

1. The skill has three cases or more that are gaps (without-arm score below 1.00).
2. No prompt names the skill or tells the agent to use a skill.
3. One case is a request that the skill must not handle, with `min: 0`, `max: 0`, `arm: both`.
4. Each other case has `skill-fired.md`, and it passed in each with-arm run.
5. Each case has one grader on the result and one grader on the steps.
6. No `llm` grader reads a file. No grader has the target `files`.
7. Each `llm` grader has one `PASS if` and one `FAIL if` with concrete conditions.
8. Each build, test or check outcome is a file that a `regex` grader reads, with a `tool_used` grader for the command.
9. The scores are from 3 runs for each arm, with the two arms.
10. The suite ran with each model that uses the skill, and with no other model.
11. Each failed grader was read in the report, and its failure is a fault of the code, not of the grader.
12. The report gives the with-arm score, the without-arm score and Δ for each case and each model.
