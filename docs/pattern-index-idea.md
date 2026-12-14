# Idea: a skill is an index, and the patterns are real code

14 December 2026. An idea to look at again. Not tested, not built.

## The idea

A recipe skill holds its code examples inside `SKILL.md` today. In the idea, the examples become real pattern files, and the skill becomes a short index:

```
Building a search or filters  → read patterns/search-and-filters/
Building a data table         → read patterns/data-table/
Building a form               → read patterns/form-with-mutation/
```

## Why

The cleanup cut the prose of the frontend skills by 80% (21,845 → 4,444 words), but the total by only 53% (24,616 → 11,560), because the code examples grew (2,771 → 7,116). The code is the part that works, so it does not shrink. In the idea it leaves the skill.

## Where each thing lives

| Thing | Where |
| --- | --- |
| How to build (the recipes) | Pattern files: real code that compiles, passes lint and passes its tests |
| A "never" rule that lint can check | Lint |
| A "never" rule that lint cannot check ("never put a create form in a sheet") | A line of the skill |
| A choice that comes before the code ("a dialog or a page?") | A line of the skill |
| A rule about one line of a pattern | A comment at that line |
| Was it built right | Review, the flows, the evals |

## Gain

- A pattern file has a check (the compiler, lint, tests). An example inside a `SKILL.md` has none: one example of the backend rewrite broke our own lint rule.
- A pattern file costs no tokens until the agent reads it.
- An index of 20 lines comes back whole after a compaction, and it says which file to read again.

## Risk

- The agent sees a pattern only when it opens the file. A rule inside `SKILL.md` is in front of the agent as soon as the skill loads.
- A pattern file shows what to write. It does not say what is forbidden. So each "never" rule needs lint or a line of the skill.

## What Anthropic says

- "Examples convey the desired style and level of detail to Claude more clearly than descriptions alone." (Skill authoring best practices)
- "once Claude loads it, every token competes with conversation history and other context." (the same page)
- "Files don't consume context until accessed, so Skills can include comprehensive API documentation, large datasets, or extensive examples." (Agent Skills overview)
- "If Claude never accesses a bundled file, it might be unnecessary or poorly signaled in the main instructions." (Skill authoring best practices)

## Not known yet

- Does the agent open the pattern file, and does it follow the pattern as well as an example inside the skill?
- Where do the pattern files live: in the plugin (one sample app with its own CI), or in each scaffolded repo?
- Which "never" rules can lint not check? Nobody listed them yet.
- Does the idea fit the backend skills too?

## The test, before any switch

Change one recipe into a pattern file. Run the same task both ways with `eval-standards`: the examples inside the skill, and the index with the pattern file. Compare the rules that the agent obeys and the tokens of the run. The result decides.

## Faults that the work of 14 December showed (for the review)

- `recipe-search-and-filters` returns `{ rows, total }`; `trpc-backend-standards` forbids "a count beside the list it counts".
- `recipe-chat` says that elements.ai-sdk.dev is "deprecated"; the shadcn page says "You do not need to migrate".
- `backend-entry-points`: the idempotency key uses `Mcp-Session-Id`; the MCP TypeScript SDK docs say that the 2026-07-28 revision "is per-request and has no `Mcp-Session-Id`".
- `backend-entry-points`: no rule says what the idempotency wrapper does when the tool throws.
- `trpc-backend-tests` says that a workflow step gets "its dependencies passed in"; the step example of `backend-entry-points` builds its service inside the step.
