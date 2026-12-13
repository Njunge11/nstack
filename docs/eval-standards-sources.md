# The sources of `eval-standards`

Each rule of the skill `eval-standards` is from an Anthropic page, or from a probe run with `claude plugin eval` (Claude Code 2.1.346, 13 December 2026). The words in quotes are exact, read on 13 December 2026.

- **Eval page**: "Test plugins with evals", https://code.claude.com/docs/en/plugin-evals
- **Skill guide**: "Skill authoring best practices", https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
- **Agent evals**: "Demystifying evals for AI agents", https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- **Skills docs**: "Extend Claude with skills", https://code.claude.com/docs/en/skills
- **Subagents docs**: https://code.claude.com/docs/en/sub-agents

| Rule of the skill | Source | Exact words, or what the probe showed |
| --- | --- | --- |
| A `SKILL.md` has fewer than 500 lines | Skill guide | "Keep the `SKILL.md` body under 500 lines for optimal performance." |
| A `SKILL.md` has fewer than 15,000 characters | Skills docs | "Claude Code re-attaches the most recent invocation of each skill after the summary, keeping the first 5,000 tokens of each." The docs give no way to count tokens. 15,000 characters is our measure: 3 characters for each token, which leaves a margin for code. |
| A hook for a rule that must hold each time | Skills docs | "Claude skipped a rule that must hold every time: move the rule into a hook" |
| A skill that a slash command starts has no `Skill` call | Probe | The prompt `/probe:gamma plan` loaded the skill and the trace had 0 `Skill` calls. |
| `tool_used: Skill` counts a call inside a subagent | Probe | A forked skill's subagent called `Skill`; the grader counted 1 call. |
| An argument: `tool_used: Read` on its file | Probe | The run of `/probe:gamma plan` had one `Read` of `skills/gamma/plan.md`. |
| Two cases for a load with a condition | Agent evals; Eval page | "Test both the cases where a behavior should occur and where it shouldn't."; "set `arm: both` on a grader to score it in both arms, which is what you want for a "must not invoke the skill" check with `min: 0` and `max: 0`" |
| A preloaded skill has no call and no text in the trace | Subagents docs; probe | "The full skill content is injected, not only the description." A `regex` on the trace did not find a marker that only the preloaded skill holds, and the subagent gave the skill's fact with no tool call. |
| One grader for each rule | Agent evals | "create clear, structured rubrics to grade each dimension of a task, and then grade each dimension with an isolated LLM-as-judge rather than using one to grade all dimensions" |
| `regex` when a pattern can show the rule, `llm` when none can | Agent evals; Eval page; probe | "We recommend choosing deterministic graders where possible, LLM graders where necessary"; "`regex` graders take a `target` and `llm` graders take a `focus`. Both accept the same values". An `llm` grader with `focus: {source: file, path: …}` passed on a correct file and failed on a wrong file, 3 votes of 3 each. |
| A rule about the order of the work is checked in a real build, not by a grader on the trace | Agent evals | "There is a common instinct to check that agents followed very specific steps like a sequence of tool calls in the right order. We've found this approach too rigid and results in overly brittle tests" |
| A run loads no `CLAUDE.md` | Eval page | "no `.claude/` directory, `CLAUDE.md`, or `.mcp.json` loads from above the workspace or inside it, even one a `scaffold_script` wrote" |
| `append_system_prompt` | Eval page | "`append_system_prompt`: Text appended to the child session's system prompt" |
| What no eval can run | Eval page | "Shell commands you grant run under the sandbox's network rules"; a fixture script has "a 120-second limit" |
| A review skill: a small repo with one planted fault for each rule | Pilot | `evals/review-backend-feature/planted-faults`: the reviewer made no `Skill` call and named each of the 4 faults, which 3 preloaded skills describe, in 3 of 3 runs. |
| Git does not work inside a task | Pilot | On macOS with Apple's git only: "xcode-select: Failed to locate 'git'" inside the sandbox of a run. The eval page: "Writes are confined to the run's workspace"; Apple's git writes a cache file in the temp folder. Probe: the real program works by its full path (`/Library/Developer/CommandLineTools/usr/bin/git --version`), but `git` by name stays `/usr/bin/git` with that folder first on `PATH`, so no change of the run command repairs it. The setup script runs outside the sandbox, and git works there. |
| A hook of the plugin is active in a task | Eval page; pilot | "`claude plugin eval` loads the target plugin's skills, hooks, and agents". The read-only hook refused a command of the reviewer in a run. |
| A slash command skill runs with the plugin only | Probe | With no plugin, the agent answered that the command "isn't installed in this session". |
| A missed rule: make it more prominent | Skill guide | "reorganizing to make rules more prominent, using stronger language such as "MUST filter" instead of "always filter"" |
| The two answer cases | Agent evals; probe | "it's useful to create a reference solution: a known working output that passes all graders. This proves that the task is solvable and verifies graders are correctly configured." A fixture wrote the solution, and a `{source: file}` grader read it. |
| The `graders` of an answer case is a copy | Probe | The tool refused a link: ""graders" must be a real directory inside the case, not a symbolic link". |
| The prompt is the real request | Eval page; Agent evals | "The prompt is something a person using your plugin might type"; "It's essential that the agent in the eval functions roughly the same as the agent used in production" |
| The task states each thing that a grader checks | Agent evals | "Everything the grader checks should be clear from the task description; agents shouldn't fail due to ambiguous specs." |
| 3 runs, with the plugin and with no plugin | Eval page | "One run of a non-deterministic agent tells you little, so each case runs three times by default."; "If a case scores 1.0 both with and without the plugin, the plugin isn't what made it pass." |
| A `load-` grader is not part of the score | Eval page | "Claude Code excludes such graders from the score in both arms and reports them in the with-arm as pass/fail indicators only." |
| The model that builds with the skill | Skill guide | "Test your Skill with all the models you plan to use it with." |
| A grader that fails in each run: suspect the task | Agent evals | "a 0% pass rate across many trials … is most often a signal of a broken task, not an incapable agent" |
| Read the trace | Agent evals | "When a task fails, the transcript tells you whether the agent made a genuine mistake or whether your graders rejected a valid solution." |
| A rule that passes with no plugin leaves the skill | Skill guide | "Write minimal instructions: Create just enough content to address the gaps and pass evaluations." |

## The proof of the method

The case `evals/trpc-backend-standards/cancel-order` ran on 13 December 2026 with Sonnet, 3 runs for each arm:

- With the plugin: the skill loaded in 3 of 3 runs, and each of the 6 rule graders passed in 3 of 3 runs.
- With no plugin: the score was 0.06.
- The two answer cases: `-ref-good` 1.00, `-ref-bad` 0.00.

The case `evals/review-backend-feature/planted-faults` ran on 14 December 2026 with Sonnet, with the plugin only: each of the 4 fault checks passed in 3 of 3 runs, and the reviewer changed no file.

These rules of the skill are ours, with no Anthropic source: the measure of 15,000 characters, the wrong version of an answer, the stop after 3 rounds, and the format of the result. A task where a skill must not load, a build skill and the planner are not proven by a run yet.

Sonnet is not the model of the builders. This run proves the method, not the score of the skill.
