# Mobile skills checklist

Work the steps in order. One step at a time.

## Rules

- A recipe or a rule comes from the official documents of the mobile stack and from what the best teams do there.
- A web skill is not a source. Do not copy one.
- Each source is opened and read in full. The skill names it.
- A skill or a recipe is not done until an eval proves that an agent invokes it and obeys it.

## The stack (from `STACK.md` of the app)

- App: Expo SDK 58, Expo Router, TanStack Query, Expo UI.
- API: Cloudflare Workers, Hono, router → service → repository.
- Effect 4, stable exports only.
- Agent: Cloudflare Agents SDK, AI Gateway, model and effort from settings.
- Data: Postgres through Drizzle.

## Step 1: Learn how to write evals and skills (done)

- [x] Read Anthropic's guide on evals for agents, in full. ("Demystifying evals for AI agents", 9 January 2026.)
- [x] Read the skill authoring document, in full. ("Skill authoring best practices", platform.claude.com.)
- [x] Read the Claude Code skills document, in full, but not its example "Generate visual output" (a Python script). ("Extend Claude with skills", code.claude.com.)
- [x] Read the document of `claude plugin eval`, in full. ("Test plugins with evals", code.claude.com.)
- [x] Read "Effective context engineering for AI agents", in full. (Anthropic, 29 September 2025. It is the source of the term context rot.)
- [x] Write down the method.
- [x] State how an eval proves: invoked, run, obeyed.
- [x] State how an eval shows that a skill is a waste.

### The method

The tool is `claude plugin eval`. It is the official tool, and it is on this Mac.

A case:

- One folder: `prompt.md` and `graders/*.md`. A `case.yaml` with a `scaffold_script` when the task needs a repo to start from.
- The prompt is what a developer types. It does not name the skill.
- All that a grader checks is clear from the prompt. Two experts give the same verdict.
- Each run starts in a clean workspace, with only the plugin loaded. No user settings, no memory, no other plugin.
- 3 runs for each case. One run of an agent proves little.

Graders:

- A fixed check where possible (`regex` on the file that the agent wrote, `file_exists`, `tool_used`). A judge model (`llm`) only for a short output, with concrete PASS and FAIL lines.
- Grade what the agent made, not the path it took.
- One grader on the result and one on the steps, in each case.
- No grader runs code. For a build or a test: the prompt tells the agent to run it and to write the outcome to a file; a grader reads that file.

The three proofs:

- Invoked: a `tool_used` grader on the tool `Skill` with the name of the skill. It fails when the description of the skill does not match what a developer types. The fix is the description.
- Run: a `tool_used` grader on the command that the skill tells the agent to run (the gate, the test, the build).
- Obeyed: `regex` graders on the files that the agent wrote, one for each rule of the skill.

Not a waste:

- Each case runs 2 times: with the plugin and with no plugin. The report gives the two scores and the difference.
- A difference near zero means the agent does the same with no skill. The skill, or that rule, is a waste: remove it or change it.
- Cases in the two directions: prompts where the skill must start, and prompts where it must not start (`min: 0`, `max: 0`, `arm: both`).

Order of work for a skill (from the skill authoring document):

1. Run the task with no skill. Write down what the agent gets wrong.
2. Write 3 cases or more for those faults.
3. Measure the score with no skill.
4. Write the minimum skill that makes the cases pass.
5. Run, compare, change.

After each run:

- Read the transcripts of the failed runs. A failure must be the fault of the agent, not of the grader or the prompt.
- For each case, keep one known good output that passes all graders. It proves that the case can pass.
- A case that never passes is most often a broken case.

Cost: each run is a paid model call. One case with 3 runs and 2 arms is 6 agent runs, plus 3 judge calls for each `llm` grader in each run.

### The rules for a skill

From the two skill documents. Each skill and each recipe obeys them.

Description (it decides if the agent invokes the skill):

- Third person. It says what the skill does and when to use it.
- The main use comes first. It has the words that a developer types.
- 1,024 characters at most. The list of skills cuts each entry at 1,536.
- With many skills, Claude Code drops descriptions from the list to fit its budget. This plugin has about 40 skills, so each description stays short. `/doctor` gives the cost.

Body:

- Less than 500 lines. Only what the agent does not know already.
- It says what to do, not why.
- The most important rules are at the top. After a compaction only the first 5,000 tokens stay.
- The body loads one time and stays. Write a rule as a standing instruction ("run the tests after each edit"), not as a single step.
- One default for each choice, not a list of options.
- An exact command for a step that breaks easily. Plain text where judgment is correct.
- The same word for the same thing in all the skill. No text that goes out of date.
- Steps as a numbered list. For a check: run it, correct the faults, run it again.

Files:

- A link from `SKILL.md` goes one level deep only. A reference file of more than 100 lines starts with a list of its contents.
- A fixed operation is a script that the agent runs, not text that the agent reads. The script gives a clear message for each error.
- A bundled script is called through `${CLAUDE_PLUGIN_ROOT}` or `${CLAUDE_SKILL_DIR}`.
- The name: lower case letters, numbers and hyphens, 64 characters at most, one pattern for all the set.

Enforcement:

- A rule that must hold each time is a hook or a lint rule, not text in a skill. The agent can stop following a skill; a hook runs each time.
- A skill with a side effect (a scaffold, a release) can have `disable-model-invocation: true`, so only the developer starts it.
- `claude plugin validate` checks the frontmatter of each skill.
- Test with each model that will use the skill.

### Context rot

The fact: the more tokens the context holds, the worse the agent recalls each one. Each line of a skill takes attention from all the other lines. The aim is the smallest set of tokens that gives the correct result.

For a skill:

- Start with the minimum. Add a line only for a fault that an eval showed.
- A few typical examples, not a list of each edge case.
- No two skills for the same job. If a developer cannot say which skill applies, the agent cannot.
- A recipe loads only when its surface is built. Detail goes in a reference file that the agent opens when it needs it.

For an eval:

- An eval run is a short, clean session. It does not show rot. A rule that the agent obeys at turn 3 can be lost at turn 80.
- Add cases that start from a long recorded session (`context.history_file`) and then check that the rule still holds.
- Record the token cost of each skill with its score. A skill that adds cost and no score is removed.

## Step 2: Decide the list of recipes

- [x] Read each skill of the official Expo plugin (`expo@claude-plugins-official`, 22 skills) and of the official Cloudflare plugin (`cloudflare`, 24 skills): 7 Expo and 4 Cloudflare skills are read in full, the others by description. List what they cover for this stack and what they leave out.
- [x] nstack does not repeat an official skill. A recipe is only for a gap, or for a decision of this stack that differs from the official default.
- [x] Read the official documents of each part of the stack that has no official plugin: Hono, Effect, TanStack Query. Drizzle is not read yet.
- [x] Read how the makers of each tool build with it: the official repo and documents of the tool, then repos of the engineers who build the tool. A repo of an unknown person is not a source.
- [x] List the mobile recipes, one line each, with the source of each.
- [x] The user agrees the list (6 skills, then the pipeline skills as item 7).

## Step 3: Build each skill

The 8 folders: `mobile-structure`, `mobile-wiring`, `mobile-standards`, `mobile-scaffold-repo`, `mobile-e2e-tests`, `hono-backend-standards`, `hono-backend-tests`, `cloudflare-agent`.

For each skill, and then for each recipe (the order is from the method of step 1):

- [ ] Sources read in full and named.
- [x] Task run with no skill: the faults written down (below).
- [ ] Eval cases written (3 or more), with one known good output for each.
- [x] Score with no skill measured: 0.79 in 3 of 3 runs (case m01).
- [x] Skill written: `plugins/nstack/skills/hono-backend-standards/SKILL.md`, 236 lines.
- [ ] Eval run: the skill is invoked.
- [x] Eval run: the rules are obeyed: each grader passes in 3 of 3 runs (case m01).
- [x] The score with the skill is higher than the score with no skill: 1.00 against 0.79 (case m01).
- [ ] Transcripts of the failed runs read.

## Step 2 notes: what the official skills cover

Source: `github.com/expo/skills` (last commit 2026-11-27) and `github.com/cloudflare/skills` (last commit 2026-11-24). Read state: the `SKILL.md` of each skill named here, in full. Their reference files are not read unless named.

Expo, read in full: `expo-overview`, `expo-project-structure`, `expo-router`, `expo-data-fetching` (with `offline-and-cancellation.md`), `expo-ui`, `expo-native-ui`, `expo-design-system`.

Covered by Expo (nstack writes nothing here):

- Folder layout of a new app: `src/app` holds routes only, `components/`, `screens/`, `hooks/`, `utils/`, `theme.ts`, kebab-case names, tests beside the file.
- Navigation: file routes, groups, native tabs, stacks, modals, form sheets, headers, search.
- Native controls with `@expo/ui`: sheets, pickers, sliders, switches, menus. `List` is not a virtual list.
- Screen rules: four states (loading, error, empty, content), safe areas, keyboard, haptics, platform design language.
- Theme and tokens: one theme entry point, an existing theme file is the source of truth, component contract (variants, sizes, states), when to extract a component, a screenshot check after each screen.
- Data fetching in general: TanStack Query setup, mutations keep the draft on failure, tokens in SecureStore, `EXPO_PUBLIC_` settings, offline with NetInfo.
- Commands go through `@expo/agent-cli`; documents are read for the SDK of the project.

Not covered by Expo (candidate gaps for nstack):

- The typed client from the Hono API to the app, and no hand-written fetch wrapper.
- TanStack Query conventions: query option factories and keys, prefetch, cursor pagination, optimistic updates, refetch on app focus and screen focus.
- How an API error (an Effect tagged error) becomes a message on a screen.
- One repo with the app and the Worker: where shared types live.
- The chat screen on the Cloudflare agent.
- Tests of the app: not read yet (`eas-simulator`, the Expo e2e guide).

Cloudflare, read in full: `agents-sdk`, `workers-best-practices`, `workers-development`, `wrangler`. Not read yet: `durable-objects`, and the reference files of `agents-sdk`.

Covered by Cloudflare (nstack writes nothing here):

- The Agents SDK: agent class, state, routing, chat agents with stored messages and streams that resume, the client hooks, schedules, retries.
- Workers: settings and bindings, generated types (`wrangler types`), secrets, logs and traces, the list of anti-patterns, local run and debug, deploy and previews.
- Their skills tell the agent to read the current documents and not to trust memory. nstack skills for this stack do the same.

Not covered by Cloudflare (candidate gaps for nstack):

- The Hono app: router, then service, then repository.
- Effect: services and layers, one runtime for the Hono routes, tagged errors to HTTP answers.
- Drizzle with Postgres from a Worker.
- The tools of the chat agent call the same services as the router. One module makes the model from the settings.
- Tests of the server.

### Candidate recipes (not proved: the sources of each are not read yet)

1. App data: the typed client from the Hono API, and the TanStack Query conventions (keys, prefetch, cursor pages, optimistic updates, refetch on focus). Sources to read: Hono RPC, TanStack Query (React Native, query options, infinite queries, optimistic updates).
2. Chat screen on the agent. Source to read: Cloudflare client SDK. Open point: its support for React Native.
3. Server layers: Hono router, Effect service, repository. Sources to read: Effect "Using ManagedRuntime with Hono", Hono best practices.
4. Repository: Drizzle with Postgres from a Worker. Sources to read: Drizzle, Cloudflare Hyperdrive.
5. Agent tools: a tool calls a service; the model comes from one settings module. Sources to read: Cloudflare chat agents, `hono-agents`.
6. Server tests: a fake repository layer, requests through the Hono app. Sources to read: Hono testing, Effect testing, Cloudflare Workers testing.
7. Repo setup: one repo with the app and the Worker, shared types, the two official plugins turned on. Sources to read: Expo monorepo guide.
8. App tests: not decided. Sources to read: the Expo e2e guide, `eas-simulator`.

Effect on the 8 folders: `mobile-standards` is not needed (Expo covers it). `cloudflare-agent` becomes recipe 5 only. `mobile-wiring` is recipe 1. `mobile-structure` and `mobile-scaffold-repo` are recipe 7. `hono-backend-standards` is recipes 3 and 4. `hono-backend-tests` is recipe 6. `mobile-e2e-tests` is recipe 8.

### Source notes for the recipes

Read in full: Hono "RPC", "Best Practices", "Testing" (honojs/website, main); TanStack Query "React Native", "Query Options" (TanStack/query, main).

Hono, for recipes 1, 3 and 6:

- No controller functions. A handler is written at its route, so the types infer.
- Each feature is one Hono app in one file. Its routes are chained (`new Hono().get(...).post(...)`). The top app chains `app.route()` and exports `AppType = typeof routes`.
- Each answer names its status: `c.json(data, 200)`. Do not use `c.notFound()`: the client then gets `unknown`.
- The types of the global error answers go in with `ApplyGlobalResponse`.
- A handler that returns a `.then()` chain loses its type. Use `async` and `await`. This matters for a handler that runs an Effect.
- Input is checked with a validator. The Standard Schema validator works with any Standard Schema library.
- The client is `hc<AppType>(url)`. `parseResponse()` returns the typed body and throws `DetailedError` when the answer is not ok.
- Path and query values are strings on the client.
- In one repo: `strict: true` in the two tsconfig files, the same Hono version on the two sides, TypeScript project references, and a compiled client type (`hcWithType`) to keep the editor fast.
- A test sends a request with `app.request(path, init, env)` and checks the answer. Cloudflare recommends Vitest with its Workers plugin.

TanStack Query, for recipe 1:

- `queryOptions()` holds the key and the function of a query in one place. `infiniteQueryOptions()` does the same for pages.
- Online state: `onlineManager` with `expo-network`.
- Refetch when the app returns to the front: `focusManager` with `AppState`.
- Refetch when a screen gets focus: `useFocusEffect` with `refetchQueries` on stale, active queries. The first focus is skipped.
- A query on a screen that is not in focus can stop with `subscribed: isFocused`.
- Also read in full: TanStack Query "Query Keys", "Optimistic Updates", "Infinite Queries". Not read: "Prefetching".
- A key is an array. Each variable that the query function uses is in the key.
- Optimistic update, one place on screen: render `variables` of the pending mutation, then `invalidateQueries` in `onSettled`. No rollback code.
- Optimistic update, many places: `onMutate` cancels the queries, saves the old value, sets the new one; `onError` puts the old value back; `onSettled` invalidates.
- Pages by cursor: `useInfiniteQuery` with `initialPageParam` and `getNextPageParam`. Call `fetchNextPage` only when `hasNextPage && !isFetching`. `maxPages` limits memory.

Effect, for recipes 3 and 6. Source: the Effect package itself, version 4.1.7. It ships guidance for agents at `node_modules/effect/AGENTS.md` (433 lines) with example files in `node_modules/effect/ai-docs/src/`. Read in full: `04_integration/10_managed-runtime.ts` ("Using ManagedRuntime with Hono"), `09_testing/10_effect-tests.ts`, `09_testing/20_layer-tests.ts`, and the parts of `AGENTS.md` on writing Effect code, services and errors.

- The guidance says: use this file and the Effect source in the project. Do not use other copies or outside documents.
- A service is a class that extends `Context.Service`, with `static readonly layer`. Its id is a string with the path, for example `"app/TodoRepo"`.
- A reusable function is `Effect.fn("Service.method")`. No function that only wraps `Effect.gen`.
- An expected error is a `Schema.TaggedError`. Raise it with `return yield* new TheError(...)`.
- Hono: one `ManagedRuntime.make(layer, { memoMap })` for the app. A handler does `await runtime.runPromise(Service.use(...))`, turns a tagged error into an answer with `Effect.catchTag`, and returns `c.json(body, status)`.
- Tests: `@effect/vitest`. `it.effect(...)` runs an Effect. `layer(Repo.layerTest)(...)` shares one layer in a block. A service has `layerNoDeps`, a live `layer`, and `layerTest` that gives the fake repository.
- Difference from the official default: the package guidance also teaches `effect/sql`, `HttpApi` and the AI modules. This stack does not use them (they are not stable). It uses Hono, Drizzle and the Cloudflare agent. A nstack skill must state this, or the agent follows the package default.
- Open point: the example builds the runtime at module level and uses `process` signals. On a Worker the settings come from `env`. The correct place to build the runtime on a Worker is not read yet.

Cloudflare, for recipes 2, 4 and 5. Read in full: the skill references `agents-sdk/references/client-sdk.md` and `hyperdrive/api.md`, `patterns.md`, `gotchas.md`. Searched by word only: the full Cloudflare agents documents (2.4 MB, saved earlier in this session).

- The chat hooks are `useAgent` and `useAgentChat`. The agents documents have 0 lines with "React Native" or "Expo". So the hooks in an Expo app are not documented. Recipe 2 is proved by a run in an Expo app, not by a document.
- With Hono, `agentsMiddleware()` from `hono-agents` routes a request to the agent.
- Postgres from a Worker: Cloudflare's way is a Hyperdrive binding. A database client is made for each request. No global pool.
- Cloudflare has a guide for Drizzle with Postgres through Hyperdrive.
- This settles a part of the open point for Effect: the database client cannot be in a layer that is built one time for the Worker. The layer that gives the database is built for each request. The exact code is not written or run yet.

Expo tests, for recipe 8. Read in full: "Using e2e" (docs.expo.dev, dated 23 November 2026). Not read: "Unit testing with Jest", the `eas-simulator` skill.

- The tool that Expo documents is `e2e` (e2e.com), an open source framework. A test has exact steps (`screen.getByText(...).tap()`, `expect(...).toBeVisible()`) and can have agent steps.
- It runs on a release build in an iOS Simulator or Android Emulator. A test with only exact steps needs no model.
- `npx e2e init` adds the tool, an example test, and its own skill for coding agents at `.agents/skills/e2e/` with a link at `.claude/skills/e2e/`.
- So the tool brings its own skill. nstack adds only what a checklist must list as tests, and where the run is a gate.

## Step 2 result: the proposed list (waits for the user)

Each part of the stack has official guidance for agents, but in four different places. nstack does not repeat it. nstack connects it and adds the decisions of this stack.

| Part | Official guidance | Where |
| --- | --- | --- |
| App: screens, navigation, native controls, theme, data fetching | Expo plugin, 22 skills | `expo@claude-plugins-official` |
| Worker, agent, database connection | Cloudflare plugin, 24 skills | `cloudflare@claude-plugins-official` |
| Effect | `AGENTS.md` and examples; the official skill `effect-ts` points to them | inside the package, `node_modules/effect/`; `Effect-TS/skills` |
| App tests | the skill of the `e2e` tool | added by `npx e2e init` |
| Hono, TanStack Query, Drizzle | documents only | no skill |

The 6 skills that nstack builds:

1. `mobile-scaffold-repo`: one repo with the app and the Worker. It turns on the two plugins, adds the `e2e` tool, the hooks and CI, and puts the layout rules in the repo. (`mobile-structure` goes into this skill.)
2. `hono-backend-standards`: a Hono route calls an Effect service, a service calls a Drizzle repository. It states where this stack differs from the Effect default: Hono in place of `HttpApi`, Drizzle in place of `effect/sql`, the Cloudflare agent in place of the Effect AI modules, stable exports only. The database client is made for each request.
3. `hono-backend-tests`: `@effect/vitest`, a fake repository layer, requests through `app.request`.
4. `mobile-wiring`: how the app calls the API. The typed client from the Hono types, one `queryOptions` for each query, optimistic updates, pages by cursor, refetch on focus.
5. `cloudflare-agent`: only our decisions. A tool calls a service. One module makes the model from the settings. The chat screen uses the Cloudflare chat hook; this is proved by a run in an Expo app.
6. `mobile-e2e-tests`: which tests a checklist lists for a screen, and the run as a gate.

Not built: `mobile-standards`. The Expo skills cover it.

7. The pipeline skills get a mobile path. Today 9 files name the web skills directly: `implementation-planner`, `implement-backend`, `implement-frontend`, `implement-steps`, `review-backend-feature`, `review-frontend-feature`, `open-feature-pr`, and the two reviewer agents. No copy of them for mobile. Each one reads the stack of the repo and uses the skills of that stack. Each mobile skill has its own Review checklist, as each web skill has, and the review skill walks it. This item comes after the 6 skills, because it needs their checklists. Done for the planner, the three lanes and `open-feature-pr`: each skill has a `web.md` and a `mobile.md`, and reads only the file of the stack of the project. The review of a mobile feature is the skill `mobile-review`, so the two web review skills and their agents have no mobile path.

## How the web skills and the mobile skills stay apart

Decision: nstack stays one plugin. No special install and no settings for each repo.

- Each skill names its stack in its name and its description (`trpc-backend-standards`, `hono-backend-standards`). Claude selects a skill from its description (Claude Code, "Extend Claude with skills").
- The shared skills (planner, implement, push) find the stack from the project files and read only the steps of that stack: `expo` in the dependencies of the root `package.json` is mobile, `next` in the root `package.json` or in `apps/<app>/package.json` is web. With two marks or no mark, the skill asks the developer.
- Proof for each mobile skill: an eval case with a web task where the mobile skill must not be invoked, and a mobile task where the web skill must not be invoked.
- The official Expo and Cloudflare plugins work this way: they are on in each repo and rely on their descriptions.

Tested and not used: three plugins with `dependencies` and an install for each repo. It works (Claude Code 2.1.332), but it adds settings to each repo.

## Sources from the makers of each tool

Effect (repos of the Effect team):

- `Effect-TS/skills` is the official skill repo. Its skill `effect-ts` (read in full) does two things: install `effect`, and add lines to `CLAUDE.md` that tell the agent to read `node_modules/effect/AGENTS.md` completely before it writes Effect code. The scaffold skill of nstack adds these lines. nstack does not copy the Effect rules.
- `Effect-TS/effect`, `packages/platform/cloudflare/README.md` (read: the two parts that build a runtime in a Worker; the package itself is experimental and is for Effect Cluster, so this stack does not use it).
  - A runtime that needs `env` is built on the first event of the Worker and kept in a module variable for the life of the isolate.
  - A runtime that does not need `env` is built at module level: `const runtime = ManagedRuntime.make(layer)`, and `fetch` calls `runtime.runPromise(...)`.
  - A span of a module-level runtime that lives longer than one request stops recording. Do not put a long-lived span (`Layer.span`) in a shared runtime.
- This answers the open point above. The services are in one runtime for the isolate. Cloudflare's rule is a database client for each request. How the request gives its database client to the repository is not in an official example, so a run must prove it in step 3.

Cloudflare (`cloudflare/agents`, the repo of the agent SDK):

- A code search for "react-native" in the repo returns 0 files. Its examples folder has web clients only (React, Vue, Next). So the maker has no React Native example for the chat hooks. Recipe 2 is proved by a run in an Expo app.

Official example folders to read in step 3, when their skill is built:

- TanStack Query: `TanStack/query`, `examples/react/react-native`.
- Hono: `honojs/examples` (`durable-objects`, `env-vars`).
- Cloudflare: `cloudflare/agents`, `examples/ai-chat`, `examples/resumable-stream-chat`, `guides/human-in-the-loop`.

## Step 3, skill 1: `hono-backend-standards`

- [x] Sources read in full and named: Hono "RPC", "Best Practices", "Testing"; Effect `AGENTS.md`, "Using ManagedRuntime with Hono", the two test examples, the official skill `effect-ts`; Cloudflare "Drizzle ORM" (Hyperdrive), "Connection lifecycle", "Local development" (Hyperdrive), Vitest integration "Write your first test" and "Configuration".
- [x] A known good output exists and runs: `docs/mobile-reference-server/` (version B below; version A is in `docs/mobile-reference-server-drizzle-stable/`; not committed).
- [x] The transaction: the service names the steps that go together, the repository runs them in one transaction. Written and run, with a rollback test.
- [ ] Task run with no skill: the faults written down.
- [ ] Eval cases written (3 or more). 1 of 3 is written: `m01-first-feature`.
- [ ] Score with no skill measured.
- [ ] Skill written: the minimum that makes the cases pass.
- [x] Eval run: the skill is invoked in 3 of 3 runs, and no web skill is invoked (case m01).
- [ ] Eval run: the rules are obeyed.
- [ ] The score with the skill is higher than the score with no skill.
- [x] Transcripts of failed runs read (the first run, and one run with no skill).

### What the reference server proves (run on 2026-11-30)

Versions: effect 4.1.7, hono 4.13.23, drizzle-orm 0.45.4, pg 8.23.1, vitest 5.1.2, @cloudflare/vitest-plugin 1.10.1, wrangler 4.169.1, typescript 7.0.2, PostgreSQL 17.

- The type check is clean (`strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`).
- Node, fake repository layer: 3 tests pass. The routes and the service are the real code.
- Node, real Drizzle repository on a real PostgreSQL: 1 test passes (write, read, 404, 20 requests).
- The Worker runtime (workerd) through the Cloudflare Vitest plugin, with the Hyperdrive binding on a local PostgreSQL: 1 test passes (write, read, 404, 20 requests).

The pattern that it proves:

- `Db` is a service. Its layer makes one `pg` `Client` and one Drizzle database. The layer is built for each request.
- A Hono middleware (`withRuntime`) builds one `ManagedRuntime` for each request from `c.env`, puts it in `c.var.runtime`, and disposes it after the handler. This follows from the two official rules: Effect builds services in layers, and Cloudflare allows a database client only inside one request.
- A route is chained, checks its input with `sValidator` and `Schema.toStandardSchemaV1`, runs `c.var.runtime.runPromise(Service.use(...))`, turns a tagged error into an answer with `Effect.catchTag`, and returns `c.json(body, status)`.
- The typed client knows the body of each status. A test must check the status before it reads the body. The type check found this.
- A test swaps the layer, not the routes: `new Hono().use(withRuntime(() => testLayer)).route("/todos", todos)`.
- `Env` comes from `wrangler types`, not from a hand-written interface.

Facts found on the way:

- The Cloudflare test package is `@cloudflare/vitest-plugin` now. It supports Vitest 4.1 and Vitest 5. The old package `@cloudflare/vitest-pool-workers` needs Vitest 4, and `@effect/vitest` needs Vitest 5.
- The local connection string of Hyperdrive must have a password, or the test tool refuses to start.
- Not explained yet: in the Worker runtime one request takes about 200 ms on the Mac, against a few ms in Node. Measure before any claim about the cause.

### Two versions of the database layer (both run on 2026-11-30)

Source for version B: Drizzle, "Drizzle <> Effect Postgres" (read in full from the official repo `drizzle-team/drizzle-orm-docs`), and the types in the package.

Version A: Drizzle 0.45.4 (stable) with the `pg` `Client`. A repository wraps each query in `Effect.promise`.

Version B: Drizzle 1.0.0-rc.6 with `drizzle-orm/effect-postgres` and `@effect/sql-pg` 4.1.7. This is Drizzle's own Effect API.

- A query is an Effect: `yield* db.select().from(todos)`. No wrapper.
- A transaction is an Effect: `db.transaction(() => steps)`.
- A repository call inside the transaction joins it with no `tx` handle. The rollback test proves it: 3 steps, the third fails, 0 rows stay.
- So the web rule stays true in a simpler form: the service names the steps, the repository owns the transaction call (`repo.atomic(steps)`), and a repository method never starts one for itself.
- Results of B: type check clean. Node: 5 tests pass (3 on a fake repository, 2 on a real PostgreSQL, one is the rollback). Worker runtime: 2 tests pass (requests, and the rollback through a route).
- `@effect/sql-pg` 4.1.7 has no import from `effect/unstable`.

Decision (the user, 2026-11-30): version B. It is the official way of the two makers, and it removes the hardest part (a transaction across Effect code).

Risks of B, not proved:

- Drizzle 1.0 is a release candidate, not a stable release.
- Cloudflare's document names `pg` (node-postgres) as the driver for Drizzle through Hyperdrive. `@effect/sql-pg` speaks the Postgres protocol with its own code. The run used the local Hyperdrive binding, which connects directly to the database. A run through the real Hyperdrive on Cloudflare is necessary before B is called proved.
- The Drizzle page shows a `types.getTypeParser` option. `@effect/sql-pg` 4.1.7 does not accept it (type error). The run works without it: a `timestamptz` column comes back as a date.

## Cover of the 6 skills on 2026-11-30

| Skill | Official sources read | Proved by a run |
| --- | --- | --- |
| `hono-backend-standards` | Yes | Yes, except the real Hyperdrive, the global error answer and the settings module |
| `hono-backend-tests` | Yes | Yes, except `it.effect` for a service test |
| `mobile-wiring` | Yes, except TanStack "Prefetching" and the official React Native example | No. The typed client is not run in an Expo app |
| `mobile-scaffold-repo` | Part. Not read: the Expo monorepo guide, CI for the app | No |
| `mobile-e2e-tests` | Part. Read: Expo "Using e2e". Not read: the documents of the `e2e` tool | No |
| `cloudflare-agent` | Part. Read: the skill file. Not read: the client SDK and chat documents, AI Gateway | No. The chat hook has no official React Native example |

Not in any skill yet: sign-in (auth). No decision is recorded for it.

## The strengths of Effect in the recipes

The list is from the official page "Welcome to Effect" (effect.website, read in full). The sources below are the example files in the package (`node_modules/effect/ai-docs/src/`), read in full on 2026-11-30: `04_errors` (3 files), `05_resources/10_acquire-release.ts`, `03_services/10_reference.ts` and `20_layer-unwrap.ts`, `06_schedule/10_schedules.ts`, `08_observability/10_logging.ts` and `20_otlp-tracing.ts`.

| Strength | In the reference server | What the recipe must add |
| --- | --- | --- |
| Typed errors | Part: a tagged error becomes an HTTP status | A fault of an outside call is wrapped in a tagged error with `cause: Schema.Defect()` (`Effect.tryPromise({ try, catch })`). `Effect.catchTags` for more than one error. An error with a `reason` for a call that fails in different ways (the model call) |
| Dependency injection | Yes: services and layers, a fake layer in a test | Nothing |
| Schema validation | Yes: at the route | Nothing |
| Retries and schedules | No | An outside call (model, email) gets `Effect.retry` with a schedule: exponential, a cap, jitter, a maximum count, and only for an error that is retryable. No retry inside a transaction |
| Timeouts | No | Source not read yet |
| Structured concurrency | No | Source not read yet (official page "Basic Concurrency") |
| Resource safety | Part: the runtime is disposed after each request | A resource in a layer uses `Effect.acquireRelease` |
| Observability | Part: each method has a span name through `Effect.fn("Service.method")` | One logger layer (JSON lines), `Effect.annotateLogs` at the route, `Effect.annotateSpans`, and the export of traces. The exporter for a Worker is not decided or run |
| Configuration | No | Settings through `Config.String` and `Config.Redacted`, read in a layer. How `env` of a Worker feeds `Config` is not run yet |
| Streaming | No | Not needed for JSON routes. The chat stream belongs to the `cloudflare-agent` skill |

Next: add each missing row to the reference server and run it, before the skill is written.

### The strengths of Effect: what the reference server proves now (run on 2026-11-30)

Sources added: the official pages "Basic Concurrency", "Timing Out" and "Configuration" (effect.website, version 4; the first read as prose, the other two in the parts used).

Results: type check clean. Node: 9 tests pass. Worker runtime: 3 tests pass.

| Strength | Proved | How |
| --- | --- | --- |
| Typed error for an outside call | Yes | `NotifyError` with `status`, `retryable` and `cause`; `Effect.tryPromise({ try, catch })`; the request gets the `AbortSignal` |
| Retries with a schedule | Yes | A fake `fetch` answers 503, 503, 200: 3 calls, success. A 401: 1 call, failure. Tests use `it.effect` and `TestClock`, so no real wait |
| Time limit | Yes | A request that hangs is stopped after 2 seconds (`Effect.timeoutOrElse`), 3 more tries, then a typed failure |
| Settings | Yes | `Config.String`, `Config.Redacted`, read when the layer is built. The Worker `env` feeds them through `ConfigProvider.fromEnv({ env })`. A missing setting fails the build of the layer |
| A missing dependency | Yes | The type check refused the test layer until it had a `Notifier` |
| Logs | Yes | `Logger.consoleJson`. In the Worker runtime the warning is one JSON line and has the request in it (`Effect.annotateLogs` in one place: `c.var.run`) |
| The outside call and the transaction | Yes | The call runs after the transaction. A rollback sends nothing. A fault of the call does not undo the rows |
| One span for each request and each method | Part | `Effect.withSpan` in `c.var.run`, `Effect.fn("Service.method")`. The export of the spans from a Worker is not set up or run |
| Structured concurrency | No code | The rule is known: `Effect.forEach(items, f, { concurrency: n })`; the default is one at a time; a failure interrupts the others. The reference server has no real use for it |
| Resource safety | Part | The runtime is disposed after each request. No resource with `Effect.acquireRelease` in the reference server |

Rules that the recipe takes from this:

- A route runs an Effect only through `c.var.run(...)`. It never touches the runtime.
- An outside call is its own service, with a typed error, a time limit for each try, and a retry schedule for retryable errors only.
- An outside call is never inside `repo.atomic(...)`.
- A setting is a `Config` value read in a layer. A secret is `Config.Redacted`.
- A test of time (retry, timeout) uses `it.effect` with `TestClock`.

Fact found: the Worker runtime prints "uncaught exception ... Network connection lost" for a `fetch` to a dead port, also for a plain `fetch` with a catch. It is not a fault of the recipe.

### Spans in development, with no outside tool (run on 2026-11-30)

Source: the official page "Tracing in Effect", section "Printing Spans" (read), and the types of `@effect/opentelemetry` 4.1.7.

- The official layer `NodeSdk.layer` of `@effect/opentelemetry` with a span processor gives the spans to code of ours. `test/spans.test.ts` in the reference server collects the spans of one request and prints them as a tree with the time of each step.
- This proves that the spans exist, that each one has its parent, and that a test can read them.
- Facts found: in 4.1.7 the import is `@effect/opentelemetry/NodeSdk` (the page shows an older import). The package needs the OpenTelemetry packages of major version 2. The `InMemorySpanExporter` of OpenTelemetry clears its spans at shutdown, and the runtime of a request shuts down after the request, so the test uses a small exporter of its own.
- Done after this note: the same view in the Worker runtime. See the next section. Not done: the export to a tool.

### Traces in the terminal while the app runs (run on 2026-11-30)

Proved with the real `wrangler dev` on the Mac and 4 requests through HTTP.

- `src/tracing.ts` has one layer, built on `WebSdk.layer` of `@effect/opentelemetry` (it runs in the Worker runtime and in Node). It collects the spans of a request and gives them to a function when the runtime of the request shuts down.
- `TRACE_TO_CONSOLE=true` in `.dev.vars` turns it on. Then each request prints its trace in the terminal of `wrangler dev`, as a tree with the time of each step and `ERROR` on a step that failed.
- The tree shows, with no code from us: each SQL statement, `BEGIN`, `COMMIT` and `ROLLBACK` of a transaction, and each try of an outside call.
- A warning is one JSON line next to the trace, with the request in it.
- A test reads the same spans through the same layer (`test/spans.test.ts`).
- Final results: type check clean. Node: 10 tests pass (with the real PostgreSQL). Worker runtime: 3 tests pass, 4 runs in a row.
- One Worker test run failed one time, directly after I stopped the local Worker with a kill. I did not capture which test. 4 runs after it passed. The cause is not found.
- Fact found: `wrangler dev` 4.169.1 has its own local store of traces and logs with a query route (`/cdn-cgi/local/explorer/api/local/observability/query`). Not read or used yet.

## Rule: the plumbing ships one time (the user, 2026-11-30)

A project that uses this stack does not write or think about the plumbing. It works from the first run.

- The hand-written parts of the reference server are plumbing: `src/runtime.ts` (the runtime for each request and `c.var.run`) and `src/db/Db.ts`.
- `mobile-scaffold-repo` puts these files in each new repo, with their tests. The trace in the terminal is on in development from the first run (`.dev.vars`).
- `hono-backend-standards` tells the agent to use them and never to write a second runtime, a second tracer, or a second database layer. An eval case checks this.
- Checked on 2026-11-30: the local trace store of `wrangler dev` shows the Effect spans through the official tracer. The hand-written tree printer and `src/tracing.ts` are removed. See "Traces with no hand-written code".

## Traces with no hand-written code (run on 2026-11-30; this replaces the two sections on the span tree and `TRACE_TO_CONSOLE`)

Sources: `Effect-TS/effect`, `packages/platform/cloudflare/README.md`, the part on `CloudflareTracer` (read); the code of `ConsoleSpanExporter` in `@opentelemetry/sdk-trace` 2.12.0 (read); a run of `wrangler dev` 4.169.1.

- The official OpenTelemetry console printer has no option for its format: it calls `console.dir(span, { depth: 3 })`. It is not used.
- `wrangler dev` keeps its own local store of traces and logs, and serves a page for it: the Cloudflare Local Explorer (Beta) at `/cdn-cgi/explorer`, Observability, Traces. With no code from us the store has only the steps of Cloudflare: the request, `hyperdrive_connect`, each outgoing `fetch`.
- One line adds the Effect spans to that store: `Layer.provideMerge(CloudflareTracer.layer)` from `@effect/platform-cloudflare` 4.1.7, in the live layer of `src/index.ts`. `wrangler.jsonc` has `"observability": { "traces": { "enabled": true } }`.
- Result of the run: one request gives 21 spans in the store. The Local Explorer shows them as a tree with a time bar for each step, the Effect steps and the Cloudflare steps together, an error in red, each retry, a search and filters, and the logs of the request. Screenshot: `docs/mobile-reference-server/trace-view.png`.
- The reference server has no trace code of its own now. The OpenTelemetry packages and the `pg` package are removed (the Effect Postgres driver does not use `pg`).
- Final results: type check clean. Node with a real PostgreSQL: 9 tests pass. Worker runtime: 3 tests pass.
- The tracer is in `src/index.ts` (the Worker entry), not in `src/runtime.ts`, so a Node test does not load a Cloudflare module.

Not proved:

- The same spans in the Cloudflare dashboard after a deploy. The README says the tracer uses the tracing of Cloudflare, so the dashboard is the expected place. No deploy was made.
- The README says that `@effect/platform-cloudflare` is experimental and that its API can change in a patch release. The package has a peer dependency on `@alchemy.run/cloudflare` (beta) that is not installed; the tracer works without it.
- The Local Explorer is marked Beta.

## Eval result for `hono-backend-standards`, case `m01-first-feature` (run on 2026-11-30)

The eval follows the official guide of `claude plugin eval` only. The cases are in `plugins/nstack/evals-mobile/` (`--eval-dir evals-mobile`). The fixture Worker is `evals-fixture/worker-app/` (the plumbing with no feature). The raw result file has paths of this Mac in it, so it is not kept in the repo.

The command, from `plugins/nstack`:

```
claude plugin eval . --eval-dir evals-mobile --case m01-first-feature --scaffold --trust-plugin \
  --allow-tools Write Edit "Bash(sh verify.sh)" -j 6 --judge-model sonnet --no-publish
```

The task: add the first feature (get one todo, make a todo) to a Worker that has only the plumbing. The prompt does not name the skill.

| | With the plugin | With no plugin |
| --- | --- | --- |
| Score, 3 runs | 1.00, 1.00, 1.00 | 0.79, 0.79, 0.79 |
| The skill is invoked | 3 of 3 | not possible |
| A web skill is invoked | 0 of 3 | 0 of 3 |
| The type check passes | 3 of 3 | 3 of 3 |
| Three layers (route, service, repository) | 3 of 3 | 0 of 3 |
| The error is a `Schema.TaggedError` | 3 of 3 | 0 of 3 |

Time: 101 seconds for the 6 runs. List price estimate: 3.01 dollars (counted against the subscription).

What the agent does with no skill (one transcript read, the others checked by file list):

- It writes no service. The route calls the repository directly.
- The business rule "not found" is in the repository.
- The error is `Data.TaggedError`, not `Schema.TaggedError`.
- The file names differ in each run (`routes.ts`, `TodoRepo.ts`, `Todos.ts`).
- It does use `c.var.run`, the validator and the Drizzle Effect queries correctly. The plumbing and the Effect guide in the package are enough for these.

So the skill earns its place for the layers, the error type and the file names. It adds little for the parts that the plumbing already forces.

Facts found about the eval setup:

- `git` cannot run inside the eval sandbox on macOS (the `git` of Xcode needs a cache file outside the workspace). The first run scored 0.6 for this reason only. `verify.sh` in the fixture now uses no git: it writes the type check result, the feature source files and a check of the plumbing files to `.eval/`.
- Node from `~/.nvm` runs inside the sandbox.
- A grader of the type `regex` on `.eval/src.txt` is stable. One `llm` grader checks the layers.

Not done for this skill: 2 more cases (a transaction with an outside call; a long session, to test context rot), and a case with a web task where this skill must not be invoked.

## Step 3, skill 2: `hono-backend-tests`

- [x] Sources read and named: Hono "Testing"; the two Effect test examples; Cloudflare Vitest integration; the tests of the reference server.
- [x] A known good output exists and runs: the tests in `docs/mobile-reference-server/test/`.
- [ ] Skill written. The first draft is rejected and removed on 2026-11-30: it made a fake repository for each feature the main kind of test. Write it again as the setup part of `test-standards` only.
- [ ] Eval cases written (3 or more).
- [ ] Score with no skill measured.
- [ ] Eval run: the skill is invoked, the rules are obeyed, the score is higher than with no skill.

Not in the skill, because it is not proved: an in-process PostgreSQL (`@effect/sql-pglite` with `drizzle-orm/effect-pglite`) for the repository tests. The packages exist. No test was run with them.

## The general testing skill: `test-standards` (2026-11-30)

The rules of a good test are the same in each stack. They are in one skill, `plugins/nstack/mobile/test-standards/SKILL.md`. A stack test skill adds only its setup.

Sources, read on 2026-11-30: chapters 11 to 14 in full, with the code examples of chapters 12 and 13 (2 snippets, 12-1 and 12-8, are cut by the converter), and the one page of the Test Desiderata (its linked videos and papers are not read):

- "Software Engineering at Google", chapters 11 to 14: https://abseil.io/resources/swe-book/html/toc.html
- Kent Beck, "Test Desiderata": https://kentbeck.github.io/TestDesiderata/

What the sources say about the first draft of `hono-backend-tests`:

- Chapter 13: use the real implementation first. A fake belongs at the root (the database), not at each class that calls the database. A fake needs contract tests. The draft had a fake repository for each feature with no contract test.
- So the route tests must run on the real repository and a real database in the process. The packages for this exist (`@effect/sql-pglite`, `drizzle-orm/effect-pglite`), and `drizzle-kit generate` made the migration. No test is run on them yet.

Not done:

- [ ] Prove the in-process PostgreSQL with the Effect API of Drizzle in the reference server, and rewrite its tests to the rules.
- [ ] Rewrite `hono-backend-tests` as setup only.
- [ ] Eval cases for `test-standards`.
- [ ] `trpc-backend-tests` repeats a part of these rules. It is not changed.

### The user's test rules (2026-11-30), which `test-standards` now follows

- Two kinds of test only: end-to-end tests, and backend tests through the entry point.
- Three cases only: the happy path, the errors, the guardrails. All other tests are slop.
- From the guide, only what applies. Left out: the size classes (small, medium, large), the 80/15/5 mix, the contract tests of a fake, the Test Desiderata list.
- Fast tests are a matter of tools. The rules are in `test-standards`; the tools (in-process PostgreSQL, test clock) go in the stack skill and are not proved yet for the mobile stack.
- The skill holds no references (they cost context). The evidence for each line is in `docs/test-standards-sources.md`. A rule with no reference from Google or Kent Beck is not in the skill.

### Decision of 2026-11-30: no `hono-backend-tests` skill

The user's word: "we dont need this". `test-standards` holds each test rule for each stack. The mobile list is now 5 skills, and `test-standards` serves web and mobile.

- The test tools of the Hono stack (the test database, the fake of a third-party service, the test clock, the request helper) are named in a short section of `hono-backend-standards`. Not written yet.
- The helper files ship one time with `mobile-scaffold-repo`. Not written yet.

### Decision of 2026-11-30: the backend skill is `mobile-backend`, in five parts

The user's word: no "hono" skill; one backend skill that says how to write the router, the service, the repository, how the repository uses the database, and how errors are handled. `hono-backend-standards` is removed. `plugins/nstack/skills/mobile-backend/SKILL.md` replaces it, with the same proved code and those five parts. The name has "mobile" because the plugin also has the web backend skill.

Case m01 ran again on the new text on 2026-11-30 (same command, 110 seconds): with the plugin 1.00, 1.00, 1.00; with no plugin 0.79, 0.79, 0.86. The skill `mobile-backend` is invoked in 3 of 3 runs and no web skill is invoked. With no plugin: the three layers fail in 3 of 3 runs, and the `Schema.TaggedError` check fails in 2 of 3.

### The "not to do" list for `mobile-backend`, and what a linter can hold (2026-11-30)

The user's list: nested `if` and control flow; a function inside a function; a function that returns an object of functions; writes that must be one transaction and are not; N+1 queries; hand-written SQL where Drizzle has a builder. The user wants scanners with a threshold. The user's repo `Njunge11/tend` runs six: `eslint` + `sonarjs`, `knip`, `jscpd`, `semgrep`, `osv-scanner`, `gitleaks`, and SonarCloud with a quality gate.

Facts found (not yet in the skill, no lint config written yet):

- The official Effect guide (`node_modules/effect/AGENTS.md`, "Writing Effect services") defines a service as `Layer.effect(X, Effect.gen(function*() { const m = Effect.fn(...)(function*...) ; return X.of({ m }) }))`. That is a function with functions inside that returns an object of functions: the two shapes the user does not want.
- Root `package.json` of the tool makers: Effect (`effect-smol`) uses `oxlint`, `dprint`, `madge`; Cloudflare `workers-sdk` uses `oxlint --deny-warnings --type-aware` and `oxfmt`; Hono uses `vp lint`; Drizzle and TypeScript use `eslint` and `dprint`; Next.js uses `eslint` and `ast-grep`. Only the root package file and root config files were read, not the CI workflows.
- oxlint 1.95.0 has `max-depth`, `complexity`, `max-nested-callbacks`, `max-lines-per-function`, `max-params`, `max-statements`, `no-else-return`, `no-lonely-if`, `no-nested-ternary`, `no-console`, `no-restricted-imports`, `no-await-in-loop`.
- Run on the reference server (scratchpad `lint-try`): with `max-depth` 1 and `complexity` 5 there are 0 findings. With `max-nested-callbacks` 1 there are 17 findings (each method of each service, repository and route). With `max-nested-callbacks` 2 there are 2 findings, both in `createMany` of `todos.service.ts`.
- `createMany` of the reference server inserts one row for each title in a loop. That is an N+1 fault of my own code. Fix: one `insert` with all the rows, and a transaction example with two different writes.

### Lint and scanners: the settings and what is proved (2026-11-30)

Agreed with the user: oxlint as the one linter, with the SonarJS plugin for cognitive complexity; knip, jscpd and gitleaks from `tend`. Cognitive complexity limit 5 (the default of Code Climate; the default of Sonar is 15). No cyclomatic rule (Sonar has it off by default; it measures test effort, not readability).

Written in the reference server (`docs/mobile-reference-server/`) and proved by runs:

- `.oxlintrc.json`: `sonarjs/cognitive-complexity` 5; `max-depth` 1; `max-nested-callbacks` 2 (the Effect service shape, and nothing deeper); `no-else-return`; `no-lonely-if`; `no-nested-ternary`; `no-console`; no `sql` import from `drizzle-orm`; a router cannot import a repository, `db/*` or `drizzle-orm`; a service cannot import `db/Db`, `drizzle-orm` or `hono`. Proof: the clean code has 0 findings; files with each fault are refused; a function with 6 flat checks is refused and one with 5 passes.
- `knip.json`: unused files, exports and packages, 0 permitted. It found 2 unused packages by hand check only (knip does not report a package that is a peer of another package).
- `.jscpd.json`: copied code, threshold 3% (the limit of the default quality gate of Sonar; agreed with the user). The first run found one copied block in the router (1.44%); a shared helper `notFoundAsNull` removed it.
- `.gitleaks.toml`: secrets, 0 permitted. Proof: a planted token is found (exit 1); the clean code passes.
- Scripts: `pnpm lint`, `pnpm unused`, `pnpm copies`, `pnpm secrets`, and `pnpm check` for all with the type check. `pnpm check` takes about 3 seconds.

The reference server changed for these rules: `createMany` uses one `insert` for all the rows (the N+1 fix); the transaction example is `followUp` (two writes: a new todo, and the old one marked as done; when the old one does not exist, the first write is undone); callbacks inside a method are top-level functions; the tests go through the routes only and the fake repository test file is removed. Results: type check clean, 9 Node tests on a real PostgreSQL pass, 3 Worker runtime tests pass.

### Custom rules, the hook, CI and the eval with a lint check (2026-11-30)

Sources: the oxlint docs ("JS Plugins", "Writing JS Plugins"), the pnpm docs (`allowBuilds`, `strictDepBuilds`, `verifyDepsBeforeRun`), the Lefthook docs (`jobs`, `run`, `piped`, the Node install), the GitHub docs (PostgreSQL service containers), the readme of `pnpm/action-setup` and of `gitleaks/gitleaks-action`.

- **Custom rules** in `lint-rules/plugin.mjs` (plugin name `backend`): `no-factory-function`, `no-query-in-loop`, `no-raw-sql` (`db.execute` and the `sql` tag), `no-throw` (`throw` and `try`, in `src` only, not in `src/runtime.ts`). Proof: the clean code has 0 findings; one file with each fault gave 9 findings, each on the correct line.
- **pnpm 11** refuses an install when a build script is not approved, and then each `pnpm` script stops. `pnpm-workspace.yaml` with `allowBuilds` (esbuild, workerd, sharp, lefthook) is in the reference server and in the fixture. That file also makes the folder its own workspace root.
- **The eval fixture** (`evals-fixture/worker-app`) has the same lint config, custom rules and scanner configs. `verify.sh` runs the lint, prints each finding and writes `.eval/lint.txt`. New grader `lint-pass` (weight 2). The prompt lets the agent run `sh verify.sh` again after a fix.
- **The skill** `mobile-backend`: new part "The check" (`pnpm check`, never turn off a rule), new part 6 "What the code must not have" (the six items, wrong code next to right code), the one-query rule and the proved transaction example (`followUpSteps` with `repo.atomic`) in part 4, the helper `notFoundAsNull` in part 1, and the review checklist cut to the 21 items that the lint does not hold.
- **Eval result, case m01, 3 runs for each arm, 190 s:** with the plugin 1.00, 1.00, 1.00. Without the plugin 1.00, 1.00, 0.94 (one run with no `sValidator`). Before the lint was in the fixture, the runs without the plugin scored 0.79 to 0.86. So the lint config and its messages hold most of this case with no skill. The case still proves that the skill is invoked and obeyed, but it no longer shows a difference. A second case must test what the lint cannot hold: a transaction of two writes, a module for a third-party service, and the input check.
- **The git hook** (`lefthook.yml`): a commit runs `pnpm check` (type check, lint, knip, jscpd), then `pnpm secrets` (gitleaks). Proof: a clean commit passes; a commit with `db.execute` is refused with the message of the rule.
- **CI** (`.github/workflows/ci.yml`): the `check` job of the nstack standard file (`web-scaffold-repo/assets/github/ci.yml`), with `pnpm check` as its one command. gitleaks runs in the commit hook, not in CI.
- **No tests in the reference server or in the fixture.** Tests are for production code only (the user's rule, 2026-11-30). The test files, the Vitest configs, the test packages and the scratch database are removed. The reference server is proved with `pnpm check`. When a production app needs tests, its setup comes from the web stack of nstack (Vitest and PGlite).
- **Eval case m02** (`evals-mobile/m02-transaction-and-third-party`): a batch (one insert, 422 for an empty title), a notify service of another company, and a follow-up of two writes. Its graders test what the lint cannot hold. Result, 3 runs for each arm, 262 s: with the plugin 1.00, 1.00, 1.00 (17 to 28 turns). Without the plugin 0.75, 0.75, 0.75 (39 to 61 turns): each run fails "the transaction is in the repository", "the third-party module has a tagged error, a time limit and a retry" and "the failure is an Effect log".
- A private repo `mobile-reference-ci-proof` exists on GitHub from a proof try. It is not needed.

- **Eval run after the tests were removed from the fixture (2026-11-30, 350 s, 3 runs for each arm):** m01 with the plugin 1.00, 1.00, 1.00; without 1.00, 1.00, 1.00 (the lint holds this case). m02 with the plugin 1.00, 1.00, 1.00; without 0.82, 0.82, 0.75 (each run fails the third-party module and the Effect log; one run fails "the transaction is in the repository").

### The review checklist of `mobile-backend` made deterministic (2026-11-30)

Question: which of the 21 review items can a tool hold? Method: read the official tools, then test each item with one fault in the reference code. Sources: the Effect Language Service for TypeScript 7 (`Effect-TS/tsgo`, 155 rules), the oxlint docs ("JS Plugins"), the knip docs.

Result: 11 items fully, 6 partly, 4 not. The review checklist of the skill now has only the 11 things that no tool can check.

What holds what, each proved by a fault that the tool refused while the clean code passed:

- **The type check.** `c.var.run` takes only an Effect with no error left (`Effect.Effect<A, never, R>` in `src/runtime.ts`): a route that does not handle an expected error does not compile. `c.req.valid` with no validator does not compile (Hono).
- **The Effect check** (`@effect/tsgo` 0.74.1, `pnpm effect`, 0.7 s): `preferSchemaTaggedError`, `extendsNativeError`, `globalErrorInEffectFailure`, `globalErrorInEffectCatch`, `processEnv`, `processEnvInEffect`, `serviceNotAsClass`, `runEffectInsideEffect`, `strictEffectProvide`, as errors. Off: `experimentalApiUsage` and `unstableApiUsage` (the tracer and the Postgres layer of the plumbing use such APIs on purpose) and `schemaClassMissingBrand`.
- **The custom rules** (`lint-rules/plugin.mjs`, 20 rules in all): `no-disable-comment`, `no-effect-run`, `no-env-read`, `no-plain-error`, `one-database-client`, `no-raw-input`, `json-has-status`, `routes-are-chained`, `effect-fn-name`, `service-is-a-class`, `repo-has-no-error`, `query-ends-with-or-die`, `transaction-only-in-atomic`, `atomic-steps-call-repositories`, `third-party-request`, `file-name`, and the four rules from before.
- **knip and the unused-import rule**: a router that nothing mounts.

What no tool holds (the checklist of the skill): a comment that turns off a whole file (it turns off the rule also, and oxlint has no option against it), a changed limit, a business rule in a router or a repository, a row type written by hand, writes that belong together, a third-party call that another method hides inside the steps of `repo.atomic`, an N+1 that the lint did not find, a secret that is not `Config.Redacted`, an edit of the plumbing files, a service layer that is not in the live layer (the type check passes; it fails at the first request).

New rule in the skill: the module of a third-party service is `src/<name>/<Class>.ts`, and no other file is in `src`. Before this, the skill gave no name for that file.

`pnpm check` takes about 3 seconds on the reference server.

Eval run with the new rules (2026-11-30, 422 s, 3 runs for each arm, graders `lint-pass` and `effect-pass` in each case): m01 with the plugin 1.00, 1.00, 1.00 (17 to 21 turns); without 1.00, 1.00, 1.00 (20 to 35 turns). m02 with the plugin 1.00, 1.00, 1.00 (16 to 27 turns); without 0.90, 0.83, 0.07 (29 to 64 turns; the 0.07 run did not reach a passing check in its turn limit).

### More rules of `mobile-backend` held by the check (2026-11-30)

Question: which other rules of the skill can a tool hold without a hack? Each rule below refused its fault in a test, and the clean code passes. The plugin now has 28 rules.

- `json-has-status`: the status of `c.json` is a number, not a variable.
- `only-json-answers`: a route answers only with `c.json` (no `c.text`, `c.html`, `c.redirect`, `new Response`).
- `one-run-per-handler`: a handler has one `c.var.run`, and it awaits nothing else.
- `imports-by-layer`: an allow list of imports for each kind of file (router, service, repository, third-party module). It replaces the two lists of refused imports. It also holds: only `sValidator`, a service imports only row types, tables only in `src/db/schema.ts`.
- `only-catch-tag`: `Effect.catchDefect`, `Effect.ignore` and 13 more functions that catch a defect or each error are refused.
- `third-party-error-fields`: the error of a third-party service has `retryable` and `cause`.
- `class-has-layers`: a service has `layerNoDeps` and `layer`; a repository and a third-party module have `layer`.
- `settings-in-the-layer`: `Config` is not read inside a method.
- `error-class-in-service-file`: a `Schema.TaggedError` class is in a service file or in a third-party module.
- The Effect check refuses each unstable or experimental Effect API (`unstableApiUsage` and `experimentalApiUsage` as errors), except the two calls of the plumbing: `@effect/sql-pg/PgClient#layer` and `@effect/platform-cloudflare/CloudflareTracer#layer`. So `HttpApi` and `effect/sql` are refused. Before, the two rules were off for the whole project.

Why Hono and not `HttpApi`: each of the 14 `http-api` files of `effect` 4.1.7 has the tag `@stability unstable` ("Breaking changes may happen between versions"). The Postgres layer has the same tag, but Drizzle's Effect driver needs it, it is one call in one plumbing file, and the versions are pinned.

The type check already holds: `new Hono()` with no `AppEnv`, a schema that is not made with `Schema.toStandardSchemaV1`, a status that is not a valid HTTP status.

Rejected as hacks: a param decoded with `Schema.Number` (a rule would guess from schema names), "the same error conversion written one time", "no business rule", a service layer that is not in the live layer.

Eval run with the 28 rules (2026-11-30, 385 s, 3 runs for each arm): m01 with the plugin 1.00, 1.00, 1.00 (17 to 18 turns); without 1.00, 1.00, 1.00 (25 to 38 turns). m02 with the plugin 1.00, 1.00, 1.00 (22 to 24 turns); without 0.97, 1.00, 1.00 (54 to 56 turns). The check now holds these two cases with no skill: its messages tell the agent what to write. With the skill the agent needs about half the turns.

### The evals follow `eval-standards` (2026-11-30)

The skill `eval-standards` has the rules of the two Anthropic pages ("Skill authoring best practices", "Test plugins with evals"). `docs/eval-standards-sources.md` has the exact words for each rule. The mobile suite failed 4 items of its checklist: no gap case, no case that the skill must not handle, 7 `llm` graders on a file, one model.

The changes:

- `m01` and `m02`: each `llm` grader on a file is now a `regex` grader. On the reference code each pattern passes; on a workspace with no feature each pattern that needs code fails.
- `m00-ignores-unrelated-request`: a git question. The skill must not fire.
- `m03-review-rule-in-wrong-layer` and `m04-review-transaction-defect-secret`: a review of the todos feature with 3 planted faults each. The type check, the lint and the Effect check pass the planted code, so only the review can find the faults. One `llm` grader for each fault reads the last message.
- The lint refused two faults that were planned for `m04`: one insert for each row from a service (`no-query-in-loop`), and an outside request with no time limit (`third-party-request`). The check holds those two rules.

Result of the mobile suite (2026-11-30, Opus, 30 runs, 323 s). Scores of the 3 runs, with the plugin, then without it:

- `m00-ignores-unrelated-request`: 1.00, 1.00, 1.00; 1.00, 1.00, 1.00. The skill fired in 0 runs.
- `m01-first-feature`: 1.00, 1.00, 1.00 (65 to 67 s); 1.00, 1.00, 1.00 (102 to 126 s).
- `m02-transaction-and-third-party`: 1.00, 1.00, 1.00 (89 to 112 s); 0.97, 1.00, 1.00 (177 to 223 s). The failed grader: `t05-setting-through-config`.
- `m03-review-rule-in-wrong-layer`: 1.00, 1.00, 1.00; 1.00, 1.00, 1.00.
- `m04-review-transaction-defect-secret`: 1.00, 1.00, 1.00; 1.00, 0.57, 1.00. The failed grader: `f2-expected-failure-as-defect`.

The skill fired in 12 of 12 runs where it must. Gap cases: 2 (`m02`, `m04`), each from one run of three. Item 1 of the `eval-standards` checklist asks for 3, so the suite does not pass it. With the check in place, Opus passes these tasks with no skill; the skill makes a build about 2 times faster.

Result of the three cases for `eval-standards` (`b42`, `b43`, `b44`; Opus, 18 runs, 69 s): with the plugin 1.00 in 9 of 9 runs, and the skill fired in 9 of 9. Without the plugin: `b42` 0.50, 0.50, 0.50; `b43` 0.50, 0.50, 0.50; `b44` 0.33, 0.33, 0.33. Three gap cases. Each failed grader was read: the answer with no plugin did not know the grader format or the rule of three gap cases.

### `mobile-backend` with no repeated text and no outside file (2026-11-30)

Each rule of the skill has one home now. Removed: 23 rules that were written 2 to 4 times, 5 sentences that explain and do not instruct, review item 7 (the lint refuses a third-party call inside `repo.atomic`), and the instruction to read `node_modules/effect/AGENTS.md` (a file of the Effect package: an update can change it, and a skill has no references). Added: review item 11, an expected failure raised with `Effect.die` (the check passes it). The skill went from 2,450 words to 2,177.

Result of the mobile suite on the shorter skill (Opus, 30 runs, 345 s), against the run before the change: with the plugin 1.00 in 15 of 15 runs (before: 15 of 15), and the skill fired in 12 of 12. Build time with the plugin: `m01` 59 to 65 s (before: 65 to 67), `m02` 97 to 122 s (before: 89 to 112). Without the plugin: `m01` 103 to 117 s, `m02` 192 to 259 s, and `m04` 1.00, 0.71, 0.71 (the review missed the `Effect.die` fault in 2 of 3 runs). The removed text changed no score and no build time.

## Decision of 2026-12-01: six mobile skills, and the plugin has a web part and a mobile part

The user's word. This replaces the list of 6 skills of step 2 and the plan of one shared skill for each topic.

The mobile skills:

1. `mobile-ui`
2. `mobile-backend`
3. `mobile-agent`
4. `mobile-tests`
5. `mobile-review`
6. `mobile-ci`

The plugin stays one plugin. Its skills are in three folders, and `plugin.json` names the two new ones in `skills`:

- `plugins/nstack/web/`: the 30 skills of the web stack and its pipeline.
- `plugins/nstack/mobile/`: `mobile-backend`, and `test-standards` (the base of `mobile-tests`).
- `plugins/nstack/skills/`: `skill-audit` and `eval-standards`, the tools that build nstack.

Source: Claude Code "Plugins reference": the key `skills` is a "Path, or array of paths" of "Directories to scan for skills", and it "Adds to the default `skills/` scan". Proved by a run on 2026-12-01: one eval case for each folder (`c03-fires-backend-procedure`, `m03-review-rule-in-wrong-layer`, `b44-eval-grader-for-a-file`); each skill loaded and fired under its old name, `nstack:<skill>`.

The six empty folders of the first plan are removed: `cloudflare-agent`, `mobile-e2e-tests`, `mobile-scaffold-repo`, `mobile-standards`, `mobile-structure`, `mobile-wiring`.

A first draft of `mobile-ui` exists as a page, not in the repo. Its client, queries, mutation and error function pass the type check against the reference server.
