# The sources of `eval-standards`

Each rule of the skill `eval-standards` is from one of two Anthropic pages. The words below are exact quotes, read on 2026-11-30.

- **Skill guide**: "Skill authoring best practices", https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
- **Eval page**: "Test plugins with evals", https://code.claude.com/docs/en/plugin-evals

| Rule of the skill | Page | Exact words |
| --- | --- | --- |
| Cases before the skill text | Skill guide | "Create evaluations BEFORE writing extensive documentation." |
| Find the gaps with no skill | Skill guide | "Identify gaps: Run Claude on representative tasks without a Skill. Document specific failures or missing context." |
| Three cases or more | Skill guide | "Create evaluations: Build three scenarios that test these gaps." Checklist: "At least three evaluations created" |
| The without-arm score | Skill guide | "Establish baseline: Measure Claude's performance without the Skill." |
| Only the text that the gaps need | Skill guide | "Write minimal instructions: Create just enough content to address the gaps and pass evaluations." |
| Run again after each change | Skill guide | "Iterate: Run evaluations, compare against baseline, and refine." |
| Tasks from real use | Skill guide | Checklist: "Tested with real usage scenarios" |
| Each model that uses the skill | Skill guide | "Test your Skill with all the models you plan to use it with." |
| With 1.00 and without 1.00 is not a gap | Eval page | "If a case scores 1.0 both with and without the plugin, the plugin isn't what made it pass." |
| The prompt does not name the skill | Eval page | "a request one of your skills should handle, phrased the way a user would type it rather than naming the skill" |
| The workspace has all that the task needs | Eval page | "Each run starts in an empty working directory, so put whatever the task needs in the prompt itself" |
| A request that the skill must not handle | Eval page | "proposes prompts that should and shouldn't trigger the plugin"; "set `arm: both` on a grader to score it in both arms"; "check with `min: 0` and `max: 0`" |
| `skill-fired.md` | Eval page | "Then add a second grader that checks whether your skill is what produced the answer." |
| One grader on the result, one on the steps | Eval page | "Give each case one grader on the result, such as the final message or a produced file, and one on the steps Claude took to produce it, such as `tool_used` or `tool_order`." |
| `regex` on a file, `llm` on short output | Eval page | "For long output such as a generated file, grade it with a `regex` grader over the file's contents, which checks the whole file the same way every time. Keep `llm` graders for short outputs, with rubrics written as concrete PASS and FAIL conditions." |
| Never the target `files` | Eval page | "Your graders target `files`, the list of created paths, when you meant the file's contents. Use `{ source: file, path: <path> }` as the `target` or `focus`." |
| A build, a test or a check | Eval page | "To check that a build or test passed inside the run, have the prompt ask Claude to run it and write the outcome to a file, grade that file, and assert the command ran with a `tool_used` grader whose `input_match` names the command." |
| The regex rules | Eval page | "the default `target` is `last_message`, not the trace"; "regexes use JavaScript syntax, so put `i` in `flags` rather than writing `(?i)`" |
| 3 runs for each arm | Eval page | "One run of a non-deterministic agent tells you little, so each case runs three times by default."; "A single run is noisy, so confirm any change at the default three runs before you trust it." |
| `--runs 1 --ablation none` while you write a grader | Eval page | "`--ablation none`: every case runs one arm, which halves the cost when you don't need the comparison, such as while iterating on graders." |
| `--judge-model sonnet` | Eval page | "A small judge model can mark a correct answer wrong because it's formatted differently from what the rubric describes. Re-run with `--judge-model sonnet`, and tighten the rubric so formatting doesn't decide the verdict." |
| Read each failed grader | Eval page | "A failed grader is already expanded with its explanation, and an `llm` grader also shows the judge's votes and the evidence it was shown, which is where you find out why a run scored low." |
| Δ near 0 and `skill-fired` fails | Eval page | "a `Δ` near zero with the case's `tool_used: Skill` grader failing, which means Claude isn't choosing your skill on natural phrasing." |
| `skill-fired` passes and Δ is negative | Eval page | "If a case's `tool_used: Skill` grader passes but `Δ` is negative, suspect the judge before the plugin." |

One rule is stricter than the page. The page says "long output such as a generated file" and "short outputs", with no number. The skill makes that exact: a file gets `regex` graders, and an `llm` grader reads only the last message.
