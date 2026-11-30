---
name: skill-audit
description: Audits a skill against a built-in quality checklist and fixes the failures. Checks structure, frontmatter, body, category techniques, and loading paths, fixes each failure, and re-audits until every item passes. Use when the developer asks to audit, review, fix, or check a skill, a SKILL.md, or a plugin's skills.
argument-hint: "[path-to-skill-folder]"
---

# Skill Audit

Audit one skill at a time, fix every failure, and prove the result with a re-audit.

## Instructions

### Step 1: Read the skill and find its consumers

The skill under audit is the folder at `$ARGUMENTS`. If you did not get a path, ask the developer which skill to audit.

Read the skill's `SKILL.md` and every file in its folder (`references/`, `scripts/`, `assets/`). Then find every consumer: grep the plugin's `web/`, `mobile/`, `skills/`, `agents/`, and `commands/` for the skill's name. A consumer is anything that loads the skill or names it.

### Step 2: Classify the skill

Assign one category. The category decides which technique checks apply in Step 3.

- **Document & asset creation** — the skill produces output (documents, code, designs) to a standard.
- **Workflow automation** — the skill drives a multi-step process.
- **MCP enhancement** — the skill guides the use of an MCP server's tools.

Write the category and one sentence of evidence before you start Step 3.

### Step 3: Walk the checklist

Walk the audit checklist below row by row. Give every item a verdict: **pass** or **fail**, with `file:line` evidence. Never skip a row. Never substitute a grep for reading the file.

### Step 4: Fix every failure

Fix each failing item in the skill's files. Three limits:

- Fix the skill where it is versioned — the git repo the skill ships from. Never edit an installed or cached copy (for example under `~/.claude/plugins/`): the next update erases it. When the path you were given is an installed copy, find the source repo and fix there.
- Change only what the failing item requires. Do not rewrite passing content.
- A fix that changes the skill's meaning or scope — what it does, when it triggers, who consumes it — is the developer's decision. Ask first, with the failing item and your proposed fix.

Do not start Step 5 until every failing item has a fix in the file or a decision from the developer.

### Step 5: Re-audit and report

Walk the checklist again on the fixed files. Repeat Steps 4–5 until every item passes. Then report: the category you assigned and why; each item that failed, its evidence, and the fix applied; and the final all-pass verdict.

Report one line per item, in this form:

```
Item 4 — fail — SKILL.md:3 — the description names no trigger phrase. Fix: added "Use when the developer asks to ...".
Item 7 — pass — SKILL.md:9-41 — the five steps sit above the checklist.
```

When a fix for one item breaks another item, and the two cannot both pass, stop the loop. Report both items with their evidence and ask the developer which one wins.

## Audit checklist

### Structure

1. The folder name is kebab-case, and `SKILL.md` is spelled exactly so. No `README.md` inside the skill folder.
2. Each optional folder holds only its own kind: `scripts/` executable code, `references/` documentation loaded as needed, `assets/` templates used in output.

### Frontmatter

3. `name` is kebab-case and matches the folder name.
4. `description` states both WHAT the skill does and WHEN to use it, with specific trigger phrases a user would say. Under 1024 characters. No XML angle brackets. Not vague ("Helps with projects"), not trigger-less, not implementation jargon.
5. The description's scope is precise: its own domain is named in every trigger phrase. A negative trigger ("not for X — use the Y skill") belongs only when over-triggering was observed and reported. Never add one preventively.

### Body

6. Progressive disclosure holds for help, never for rules. A supporting file loads only when the agent chooses to read it, and an agent-frontmatter preload injects only `SKILL.md`. So every rule — a Never, a Don't, a must, a Review or Verify item, a build order the agent must follow — lives in a `SKILL.md` body. `references/` holds only material that no run must obey, such as the sources behind a rule, and the body link says what the file contains and when to load it. Reject a body line that says "load `references/<file>` before you write": that file holds rules. Body under 500 lines and under 5,000 words; when the rules do not fit, split them into a skill of their own, never into `references/`.
7. The critical instructions sit at the top, not buried mid-file.
8. Every instruction is specific and actionable — a command to run, a condition to check, an output to expect. No "validate things properly" language an agent can read two ways.
9. The body is concise: numbered steps and bullets, one home per rule, no restated content.
10. The body shows examples of correct output or correct calls, and names the common failure cases with their fixes, where the skill acts on anything that can fail.
11. The skill composes: its rules stay inside its own domain, it does not tell the agent to ignore other loaded instructions, and it does not duplicate content that another skill owns — it names that skill instead.

### Category techniques (apply the matching row only)

12. **Document & asset creation:** the standards are embedded (style guide, format rules), the output has a template, and a quality checklist runs before the output is final.
13. **Workflow automation:** the steps are explicit and ordered, each step has a validation gate before the next, and the workflow has a defined end state.
14. **MCP enhancement:** the MCP calls are sequenced explicitly, domain expertise is embedded, and common MCP errors have handling instructions.

### Loading

15. Every consumer has a real loading path: user invocation (`/name`), the description's triggers, an agent-frontmatter preload, or an explicit instruction to invoke the skill. A skill name mentioned in prose loads nothing. A skill that a lane must obey on every run loads in one of two ways: it is in the `skills:` list of the lane's agent, or the lane's skill opens with a step that invokes it with the Skill tool and a **Gate** that the transcript shows the call. A skill split off from a loaded parent joins every `skills:` list and every load step that names the parent. A skill a lane needs only for some diffs loads by an invoke step with its condition, never by a preload that every run pays for.
16. The description triggers on the obvious task and on paraphrases of it, and does not trigger on unrelated topics. Judge this by reading the description against 3 sample requests of each kind.
