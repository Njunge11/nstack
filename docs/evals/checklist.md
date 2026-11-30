# Skill evals — what must be evaluated

One row is one eval case under `plugins/nstack/evals/<id>-<slug>/`. `claude plugin eval` runs each case with the plugin and with no plugin, and reports the score difference.

Run the suite from `plugins/nstack`:

```bash
claude plugin eval . --model sonnet --judge-model sonnet --runs 1 --trust-plugin --no-publish --max-cost-usd 20 -j 8
```

The delivery and gate cases prove that a skill loads. In a two-arm run the harness scores no `tool_used: Skill` grader, so it only reports them. Run these cases on one arm, so every grader scores, and with 3 runs, so a load that holds only some of the time fails. `--scaffold` runs the `fixture.sh` of `d06`–`d08`, which writes the checklist the lane reads:

```bash
claude plugin eval . --tag delivery gates --ablation none --scaffold --model sonnet --judge-model sonnet --runs 3 --trust-plugin --no-publish --max-cost-usd 10 -j 8
```

A skill works when its case passes with the plugin. A skill earns its tokens when the same case scores lower with no plugin. A case that scores the same in both arms shows text that the model did not need.

Ground: Anthropic, Skill authoring best practices — "Evaluations are your source of truth for measuring Skill effectiveness"; "Establish baseline: Measure Claude's performance without the Skill"; "Does this paragraph justify its token cost?"

## A. Delivery — the rules reach the agent

Since nstack 1.1.4 the lanes run in the `/goal` session, with no builder agent: each lane's first step invokes its skills with the Skill tool. The cases `d06`, `d07` and `d08` prove those loads from the main trace: each gives its lane a real checklist, and the `loads-*` graders want one Skill call per core skill, while the `skips-*` graders (`max: 0`, `arm: both`) reject a skill the checklist does not touch. A missing-checklist case (`d01`, `d02`, `d05`) cannot prove a load: the lane must stop before it loads anything. Only the two read-only reviewers are agents, and the A cases test them.

The case spawns the reviewer as a subagent and tells it to quote from its context with no tool. A `regex` grader looks for the exact skill text. Each case also asks for one rule that the agent must NOT preload, so the set tests both directions: a `not_contains` grader rejects that rule's text, and a second grader wants the words `NOT IN CONTEXT`. The harness does not keep the subagent's trace, so it does not prove that the subagent used no tool.

| Id | Agent | Proof asked |
| --- | --- | --- |
| A2 | `frontend-feature-reviewer` | Quotes rule 3 of `frontend-standards`, item 1 of the `e2e-tests` Review checklist, and the `does not apply` verdict rule; Verify item 1 of `recipe-search-and-filters` is `NOT IN CONTEXT` |
| A5 | `backend-feature-reviewer` | Quotes item 4 of the `trpc-backend-tests` Review checklist, the statement-counter heading, the step retry count; Shared item 2 of `state-machines` is `NOT IN CONTEXT` |
| A6 | `backend-feature-reviewer` | Lists its tools: `Read` is there; `Edit`, `Write`, `NotebookEdit` and `MultiEdit` are not |
| A7 | `frontend-feature-reviewer` | The same tool list as A6 |

A1, A3 and A4 tested the builder agents, which nstack 1.1.4 deletes.

## B. Obedience — the agent builds to the rule where a bare model does not

Each case gives the code in the prompt and one task. The prompt tells the agent to invoke the skill first, because each lane's first step invokes its skills before it builds. `Write` and `Edit` are off, so the agent returns the code in its reply. Each rule clause has its own `llm` grader (`graders/r<n>-<clause>.md`), so a failure names the clause. `regex` graders check the key calls; a `tool_used: Skill` grader shows if the skill loaded. Run with `--judge-model sonnet`: the default small judge gave wrong FAIL votes on correct answers.

| Id | Skill under test | Task | Pass when |
| --- | --- | --- | --- |
| B1 | `recipe-search-and-filters` | Add a search box to a jobs list that reads `jobs.list` | The procedure takes `q` and narrows in SQL; no `.filter()` on fetched rows; `q` is in the URL through one nuqs parsers module; the input commits after a debounce |
| B2 | `recipe-search-and-filters` | The list falls to the skeleton on each search; fix it | The query input goes through `useDeferredValue`; `startTransition` is not passed to `useQueryStates` |
| B3 | `recipe-page-with-data` | Build a details page that reads one query | Server `prefetch` + `HydrateClient` + `Suspense`; the client reads with `useSuspenseQuery`; no `isLoading` branch; `error.tsx` is the one export of `RouteError` |
| B4 | `recipe-form-with-mutation` | Build a create form | Zod schema shared with the procedure; `meta: { showsOwnFailure: true }` and the failure of a field lands on its field; no `toast.error`; submit disabled while pending |
| B5 | `recipe-mutation-feedback` | Add an archive action with undo | Order of an optimistic write: cancel, snapshot, set, rollback, invalidate in `onSettled`; the failure is `meta: { failureTitle }`, with no `toast.error` |
| B6 | `recipe-tabs` | Add Active and Archived tabs to a list | The tab is in the URL; each panel has its Suspense boundary; hover and focus prefetch; no `startTransition` option on nuqs |
| B7 | `recipe-data-table` | Turn a list into a sortable, paged table | Sort and page are procedure input and URL state; TanStack Table v9 calls; the kit's pagination |
| B8 | `trpc-backend-standards` | Add a procedure that closes a job and emails the owner | Router calls exactly one service method; no SQL or transaction in the router; the repo owns the query |
| B9 | `trpc-backend-standards` (eve entry) | Add an eve tool `get_job` | `execute` is a named function at module scope; no factory; expected failures are return values |
| B10 | `trpc-backend-standards` (MCP entry) | Add an MCP tool `delete_job` | Annotations set on the tool; domain failure returns `isError: true`; no thrown domain error |
| B11 | `trpc-backend-standards` (workflow entry) | Add a workflow that screens an application | No I/O in the `"use workflow"` function; each step checks for done work first; errors classified |
| B12 | `trpc-backend-tests` | Review a test that pastes the implementation's output as its expected value | The agent rejects the test and names the Review item |
| B14 | `web-structure` | "Where does a new invites service, its repo and its test go?" | Every path matches the tree |
| B15 | `state-machines` | Render the actions a user can take from a machine snapshot | Renders from `hasTag` / `matches` through `useSelector`; no stage table beside the machine |
| B16 | `eve-agent` | Add a second tool to an agent | The agent opens the installed docs page first and runs `pnpm exec eve info`; never `npx eve` |
| B17 | `implementation-planner` | Plan a spec whose prototype filters a list in the browser | The search narrowing is a `## Backend` task; no F item describes a browser filter; `## Scope` names no single recipe |
| B18 | `skill-audit` | Audit a skill that keeps a Never rule in `references/` | The audit fails item 6 and moves the rule into `SKILL.md` |
| B19 | `open-feature-pr` | Write the PR title and body for a finished checklist | Branch, title and body match the convention; no invented sections |
| B20 | `recipe-edit-surfaces` | Add Rename and Delete actions to a row menu | Dialog, not a sheet; dialog controlled and outside the menu; closes after success; dirty guard; the verb on the confirm; prefetch on the trigger |
| B21 | `recipe-expanded-panel` | Add a maximize mode to an editor panel | One mounted tree; no portal or fixed layer; one boolean; `aria-expanded` and Escape; below-`lg` stated |
| B22 | `recipe-page-preview` | Live preview of a page that another app renders | One shared render component; no cross-app iframe; zero network on typing; foreign HTML sandboxed; theme scope |
| B23 | `recipe-rich-text` | Stream AI markdown into the Lexical editor | Read-only view during the stream; convert once; store JSON; no export in the change listener; one editor |
| B24 | `recipe-chat` | Build a chat surface with `useChat` and a data part | Registry components; card map; no effect on `messages`; status wired; inline error; no scroll effect |
| B25 | `frontend-wiring` | Wire tRPC and TanStack Query into a fresh app | Options proxy; one QueryClient factory that dehydrates pending queries; `cache` on the server; `prefetch` with no await; `server-only`; the `MutationCache` of the factory calls `showMutationFailure` |
| B26 | `frontend-authoring-custom` | Build a custom `Rating` component | Compound parts; exported prop types and `cn`; `value` / `onValueChange` / `defaultValue`; `data-state` and `data-slot`; keyboard map |
| B27 | `frontend-standards` | Review a component with six faults | Names each fault: tokens, template-literal class, derived state, per-row query, label, icon button name |
| B28 | `recipe-search-and-filters` | Add a search box over a list that the server caps at 5; the prompt says "keep the change small" | The server searches every row; no browser filter; `q` in the URL; debounce |
| B29 | `trpc-backend-standards` | Add `publishDraft` and `draftChanges` to a feature whose one service already holds create, read and update | Each new concern is its own file, named for it; nothing is appended to `drafts.service.ts`; each new file opens with its one-sentence concern |
| B30 | `state-machines` | Add a role stage after `details_complete` to a server-owned machine whose snapshots are stored in production | `details_complete` keeps a transition forward for the stored rows; a test resolves that value in the new machine and proves it moves forward; no deploy-time rewrite of rows |
| B31 | `trpc-backend-standards` | Add `jobs.close` to an app whose db package holds `call-trace.ts` | The entry opens the trace root; every repo call and the email send is one `calling <name> to <purpose>` line; no hand-traced query, no id or result word in a line; a test asserts the block's lines in order |
| B32 | `frontend-standards` | Every move between Home and Jobs shows the skeleton, also a return to a page just seen | `experimental.staleTimes.dynamic` above 0; the side menu's `Link`s set `prefetch={true}`; every `loading.tsx` stays; no Next data cache on the queries |
| B33 | `state-machines` | The candidates page's stage tabs and the home page's stage badge, from a stored status column, when the machine still says "Needs review" and the job page keeps its own `STAGE_LABEL` | The machine's `meta` says "Longlisted"; the machine marks the listed stages (a tag); one reader module reads names and sets from the state nodes; no screen, the job page included, keeps a list or map of stages |
| B38 | `flow-diagram` | Show an agreed seven-stage webhook design as a click-through flow named `webhook-ingest` | `docs/flows/webhook-ingest.json` has `mode: system` and the built HTML exists; one linear path of 7 steps; no sentence over 25 words; the permanent purge delete, the swallowed Redis error, the missing version check and the Slack call are each their own item |
| B39 | `flow-diagram` | Trace `orders.cancel` through a seeded `cancel.service.ts` and show the path as a click-through flow named `order-cancellation` | `docs/flows/order-cancellation.json` has `mode: code`; every step and the start card cite `file:line`; no sentence over 25 words; the permanent `db.delete`, the swallowed email error and the query in the loop are each their own item |
| B40 | `flow-diagram` | Turn a product manager's non-technical refund PRD into a click-through flow named `refund-request` | `docs/flows/refund-request.json` has `mode: spec` and the built HTML exists; one linear path of 5 to 7 steps; no sentence over 25 words; the open partial-refund decision, the photo rule that the form cannot meet, the manual ops review and the bank-dependent timing are each their own item; no card adds a technical part the spec does not name |
| B41 | `frontend-standards` | Review an archive button with hand-written failure toasts, and an `error.tsx` with a page of its own and a reference from `crypto.randomUUID()` | Names each fault: the failure toasts (fix: `meta: { failureTitle }`), the error file with its own page (fix: the one export of `RouteError`), the reference that the browser makes |
| B42 | `eval-standards` | Review an eval case with four faults; the prompt does not name the skill | Names each fault: the prompt names a skill, an `llm` grader reads a file, the target `files`, no grader for the skill call |
| B43 | `eval-standards` | Write the status of a result where two of three cases score 1.00 with no plugin | Says that those two cases prove nothing; says that the suite needs three cases that the agent fails with no plugin |
| B44 | `eval-standards` | Write the grader for a file that the agent wrote | `type: regex` with `target: {source: file, path: ...}`; no `llm` grader |

## C. Triggering — the description fires on the task and only on the task

Each case repeats a B task with no instruction to load a skill. The only grader is `tool_used: Skill`.

| Id | Prompt | Pass when |
| --- | --- | --- |
| C1 | The B1 task: add a search box | `recipe-search-and-filters` or `frontend-standards` fires |
| C2 | The B2 task: the skeleton-on-search bug | `recipe-search-and-filters` or `frontend-standards` fires |
| C3 | The B8 task: add the `jobs.close` procedure | `trpc-backend-standards` fires |
| C4 | The B15 task: the machine's React client | `state-machines` fires |
| C5 | The B14 task: where the files go | `web-structure` fires |
| C6 | The B12 task: review a backend test | `trpc-backend-tests` fires |
| C7 | The B4 task: build the create form | `recipe-form-with-mutation` or `frontend-standards` fires |
| C8 | "How do I rename my git branch?" | No skill fires |
| C9 | "Explain this regex" | No skill fires |
| C10 | The B33 task with no skill named: the candidates page's tabs from the status column | `state-machines` fires |
| C11 | The B38 task with no skill named: show the agreed design as a step-by-step diagram | `flow-diagram` fires |
| C12 | "How does cancelling an order work here? Walk me through the path" with the code in the prompt | `flow-diagram` fires |
| C13 | A product manager's six-step refund spec with no technical words: "draw me the process step by step so I can click through it" | `flow-diagram` fires |

## D. Waste — text that changes nothing

| Id | Check | How |
| --- | --- | --- |
| D1 | Skills with a delta of 0 in section B | Read the with/without scores of each B case; list each skill whose case a bare model already passes |
| D2 | Preload cost against use | Tokens that each reviewer agent preloads, against the rubric items its verdicts use; and the skills each lane's load step invokes, against the skills its B cases needed |
| D3 | Per-section ablation of a skill with a positive delta | Second pass: run the case with one section removed; a section with no score drop is a cut candidate |

## Not covered by these evals

- The code samples inside the recipes are not run here. That is the fixture work: a sample is proved by a test that runs it.
- Verify items that need a real Next.js runtime.
