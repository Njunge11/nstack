# Mobile skills: validation checklist

The orchestrator runs this file on each mobile skill after the session that wrote the skill ends. The session that wrote a skill does not validate it.

A skill with one failed line is not done. The orchestrator sends each failed line back to the writer, and runs the full file again after the fix.

`<skill>` is the name of the skill. Its items are its part of `docs/mobile-checklist.md`.

## 1. The skill follows the skill guide

- [ ] `claude plugin validate plugins/nstack` passes. The command needs the folder of the plugin, which has the manifest.
  → https://code.claude.com/docs/en/skills.md (part "Skill not triggering")
- [ ] `name` has only lowercase letters, numbers and hyphens, a maximum of 64 characters, and is the name of the folder.
  → https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices.md (part "Skill structure")
- [ ] `description` says what the skill does and when to use it, in the third person, with the words that a developer says. A maximum of 1024 characters.
  → https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices.md (part "Writing effective descriptions")
- [ ] The body of `SKILL.md` is less than 500 lines.
  → https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices.md (part "Checklist for effective Skills")
- [ ] Each line tells the agent something that it does not know. A line that explains a common concept fails.
  → https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices.md (part "Concise is key")
- [ ] One thing has one name in the full skill.
  → https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices.md (part "Use consistent terminology")
- [ ] The skill gives one way. A line that gives two ways to do one thing fails.
  → https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices.md (part "Avoid offering too many options")
- [ ] The skill has no date, no version history and no "old way".
  → https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices.md (part "Avoid time-sensitive information")
- [ ] Each example is real code, not a description of code.
  → https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices.md (part "Examples pattern")

The rules of section 1 of `docs/mobile-checklist.md`:

- [ ] Each item is the rule in brief, then a code sample.
- [ ] Each rule is in `SKILL.md`. A file in `assets/` is complete code that the agent copies. It has no rule that `SKILL.md` does not have.
- [ ] The skill has no link to a source and no name of a source. A local address and an install command in the code of a shared file are not links: they are written as plain text, never built from parts to pass a search.
- [ ] A rule that can correctly be a lint rule has its lint rule.
- [ ] A line that leaves the agent a decision ("where possible", "usually", "consider") fails.

## 2. The skill follows its references

The orchestrator does these for each item of `<skill>` in `docs/mobile-checklist.md`.

- [ ] The item is in the skill.
- [ ] The orchestrator opens the reference of the item. Each name in the code sample (function, option, component, command, file) is in the reference with the same spelling.
- [ ] The code sample has the same structure as the code of the reference. A sample that the writer made from memory fails.
- [ ] The rule says what the reference says. A rule that is stronger or weaker than the reference fails.
- [ ] An item with no link is a rule of the user: the skill has it with the same meaning.

Then for the full skill:

- [ ] The skill has no rule that is not an item of the checklist.
- [ ] Each code sample is put in a scratch project with the versions of the stack. The type check of that project passes.

## 3. The skill is invoked, and it works

Each run is a new session in a scratch project of the stack. The plugin is loaded from the repo (`--plugin-dir plugins/nstack`). The session does not load the settings of the user (`--setting-sources project,local`), so the installed copy of the plugin is not in it. The model is the model of the builders.

- [ ] Three tasks in the words of a developer, with no name of a skill, each start the skill. The transcript shows the `Skill` call with `nstack:<skill>`.
- [ ] One task of a different skill does not start `<skill>`.
- [ ] For each of the three tasks, the code that the session wrote follows each rule of the skill that the task uses. The orchestrator reads the code and names each rule.
- [ ] Each shared file that the project did not have is a copy of the file in `assets/`, with no change. The lint config has the rules of the skill.
- [ ] The type check and the lint of the scratch project pass after each task.
- [ ] The session did not ask a question that the skill answers.

These runs are not evals. Each task runs one time, and the orchestrator reads the transcript. No grader and no score.

## The tasks

The orchestrator writes the tasks of a skill before the session that writes the skill starts. A task is one or two sentences that a developer says, for example "Add a search to the list of orders."
