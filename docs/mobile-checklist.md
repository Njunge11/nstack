# Mobile skills: checklist

An agent reads this file and writes each mobile skill from it.

**The form of each item:** one decision, then one reference. The reference is code or a page with code that the agent pulls and follows. An item with no link is a rule of the user or a result of our own run.

## 1. How a mobile skill is written

- [ ] A skill shows the agent what to do, with code. It does not tell.
- [ ] Each item of a skill is the rule in brief, then a code sample.
- [ ] Each item follows the best practice that the tool prescribes.
- [ ] A rule that can correctly be a lint rule is a lint rule.
- [ ] A skill names its check: the commands that must exit with 0 before the work is done. Code that was in the project before the task and that fails the check is corrected in the same change. The agent does not ask if it must correct it, and it does not end with a failed check.
- [ ] A file that each project needs one time (a shared component, a shared hook, a config file) is a complete file in the `assets/` folder of the skill. The agent copies it from there before other work. It never writes such a file by hand. A file that a project never changes is copied over an old version. A file that a project changes (the theme, the lint config) is copied only when it is missing.

## 2. Types: the database is the one source

- [ ] Each shape is written one time, as a table in `src/db/schema.ts`.
  → https://orm.drizzle.team/docs/sql-schema-declaration
- [ ] The backend infers the row type from the table (`$inferSelect`). No row type is written by hand.
  → https://orm.drizzle.team/docs/goodies (part "Type API")
- [ ] The UI infers the type of an answer from the route (`InferResponseType`). No answer type is written by hand.
  → https://hono.dev/docs/guides/rpc
- [ ] A route selects the fields that go out. It does not send each column.
  → https://orm.drizzle.team/docs/select (part "Partial select")
- [ ] The input schema of a route names only the fields that the client can set.
  → https://github.com/honojs/middleware/tree/main/packages/standard-validator
- [ ] A column that the app reads is not renamed or removed in one step. Old app versions are on phones.
  → https://google.aip.dev/180

## 3. The structure of the repo: by feature

One package. The app and the Worker are in it.

```
<repo>/
├── src/
│   ├── app/                              routes only. Each file is thin
│   ├── features/
│   │   └── <feature>/                    everything of one feature
│   │       ├── ui/
│   │       │   ├── <feature>-screen.tsx
│   │       │   ├── <part>.tsx
│   │       │   ├── <feature>.queries.ts  the queries and mutations
│   │       │   └── cards/<card>.tsx      the chat cards of the feature
│   │       ├── api/
│   │       │   ├── <feature>.routes.ts
│   │       │   ├── <feature>.routes.test.ts
│   │       │   ├── <feature>.service.ts
│   │       │   ├── <feature>.tools.ts    the agent tools of the feature
│   │       │   └── <feature>.prompt.ts   the agent instructions on the feature
│   │       ├── db/<feature>.repo.ts
│   │       ├── design/                   <Screen>.dc.html and <Screen>.png
│   │       └── e2e/<scenario>.yaml       the end-to-end tests of the feature
│   ├── db/schema.ts                      each table
│   ├── chat/                             the chat surface: ui/, api/, db/, design/
│   ├── server/                           the Worker entry: index.ts, runtime.ts, Db.ts
│   ├── components/                       UI that two features or more use
│   ├── api/client.ts                     the one typed client of the Worker
│   └── theme.ts
├── drizzle/                              the migrations
├── test/                                 the test setup, the fakes, the Worker of an end-to-end run
├── .maestro/                             the config of the flows
├── app.json, eas.json                    the Expo app
├── wrangler.jsonc, drizzle.config.ts     the Worker
└── .github/workflows/
```

- [ ] A feature is a folder. Each file of the feature is in it.
- [ ] The chat is a surface, not a feature. `src/chat/` has the general parts. Each feature keeps its tools, its prompt and its cards.
- [ ] `src/server/index.ts` is the one file that names each feature. The Worker of an end-to-end run, `test/e2e-worker.ts`, names each feature a second time, with the fake of each third-party service.
- [ ] A feature never imports from a different feature. Shared UI moves to `src/components/`.
- [ ] A file in `ui/` imports Worker code only as a type (`import type`). A lint rule holds this.
- [ ] A route file is thin: it renders the screen of a feature.
  → https://docs.expo.dev/router/reference/src-directory.md

## 4. Sign-in

The one provider is Google.

- [ ] The library is Better Auth, with its Expo plugin.
  → https://better-auth.com/docs/integrations/expo.md
- [ ] Better Auth is mounted in the Hono app. One middleware puts the session in the context of each request.
  → https://better-auth.com/docs/integrations/hono.md
- [ ] The tables of Better Auth are Drizzle tables in `src/db/schema.ts`.
  → https://better-auth.com/docs/adapters/drizzle.md
- [ ] The Worker settings of Better Auth.
  → https://better-auth.com/docs/guides/cloudflare.md
- [ ] Google sign-in: the native Google SDK gives an ID token, and the app sends it to Better Auth.
  → https://better-auth.com/docs/authentication/google.md
- [ ] Each request of the typed client carries the session cookie from `authClient.getCookie()`.
  → https://better-auth.com/docs/integrations/expo.md (part "Making Authenticated Requests to Your Server")
- [ ] A test gets a user and a session from the Test Utils plugin, in a test-only auth config. No sign-in screen.
  → https://better-auth.com/docs/plugins/test-utils.md
- [ ] An end-to-end test gives its session to the app with launch arguments.
  → https://docs.maestro.dev/reference/commands-available/launchapp.md (part "Pass launch arguments")
- [ ] Apple sign-in is necessary before a release in the App Store, because the app has Google sign-in.
  → https://docs.expo.dev/develop/authentication.md

## The six skills

`mobile-ui`, `mobile-backend`, `mobile-agent`, `mobile-tests`, `mobile-review`, `mobile-ci`. They are in `plugins/nstack/mobile/`.

## `mobile-ui`

The stack: Expo SDK 58, Expo Router with native tabs, TanStack Query, Expo UI (`@expo/ui`), the Hono client.

### A screen is built from its design

- [ ] The developer gives the link of the design artifact. The developer does one action: a click on "Save file".
- [ ] The agent opens the link in the Chrome of the developer and clicks, in this order: "Share", "Export", "PNG", "Select all", "Export N PNGs (.zip)".
  → https://code.claude.com/docs/en/chrome.md
- [ ] The canvas shows the dialog "Save this file?" after about 40 seconds. The agent tells the developer to click "Save file". The agent does not click it: a download is a protected action, and no setting permits it.
  → https://support.claude.com/en/articles/12902446-claude-in-chrome-permissions-guide
- [ ] The agent makes a marker file before the first click. It waits for a `*-png*.zip` in the Downloads folder that is newer than the marker: Chrome adds ` (1)` to the name when an old file has the same name. It unzips the file with `zipfile` of Python. The `unzip` command of macOS fails on the names.
- [ ] The agent downloads `project/canvas.json` and each `project/*.dc.html` with its artifact tool (the `read` action, with the link).
- [ ] The name of a picture is the `title` of its board in `canvas.json`. A source file with no board gives a picture with the name of the file.
- [ ] The agent puts `<Screen>.dc.html` and `<Screen>.png` in the feature of the screen.
- [ ] The agent builds a screen from the two: the source file for each exact value, the picture for the whole screen.
  → https://help.figma.com/hc/en-us/articles/34855090823063-MCP-server-best-practices
- [ ] A source file can name a second file and a state: `<dc-import name="Today" phase="...">` names the file `Today.dc.html` in the same folder. The agent reads each file that it names.
- [ ] A value of the design that is a token comes from `src/theme.ts`, not from a number in the screen.
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-design-system/SKILL.md
- [ ] The check: the agent takes a screenshot of the built screen on the emulator, compares it with the picture, and corrects each difference. It repeats this until no difference is left.
  → https://docs.maestro.dev/reference/commands-available/takescreenshot.md
- [ ] The check is not a pixel check. The agent looks for a difference that a person can see.
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-web-to-native/SKILL.md
- [ ] A state that no picture shows (empty, error, loading) is built with the shared state components of the app. The agent invents no new look for it, and it names each such state in its report.

### The parts of an app

- [ ] The controls of a form are Expo UI components (`TextInput`, `FieldGroup`, `Picker`).
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-ui/references/universal.md
- [ ] The logic of a form is TanStack Form.
  → https://tanstack.com/form/latest/docs/framework/react/guides/react-native.md
- [ ] The input check is a Standard Schema made with Effect Schema (`Schema.toStandardSchemaV1`), the library of the Worker. The app has no second schema library. The check runs while the person types, and the message is at the field.
  → https://tanstack.com/form/latest/docs/framework/react/guides/validation.md
- [ ] A form in steps (onboarding) is one form, with one `FormGroup` for each step. A step moves forward when its check passes.
  → https://tanstack.com/form/latest/docs/framework/react/guides/form-groups.md
- [ ] The keyboard never covers the field in use.
  → https://docs.expo.dev/guides/keyboard-handling.md
- [ ] The send of a form is a mutation.
  → https://tanstack.com/query/latest/docs/framework/react/guides/mutations.md
- [ ] A list in pages is an infinite query with a cursor.
  → https://tanstack.com/query/latest/docs/framework/react/guides/infinite-queries.md
- [ ] A long list is a `FlatList` that gets the next page at its end (`onEndReached`).
  → https://reactnative.dev/docs/flatlist
- [ ] Pull to refresh is `RefreshControl`.
  → https://reactnative.dev/docs/refreshcontrol
- [ ] Each filter value is in the query key.
  → https://tanstack.com/query/latest/docs/framework/react/guides/query-keys.md
- [ ] The old list stays on the screen while a new filter loads.
  → https://tanstack.com/query/latest/docs/framework/react/guides/paginated-queries.md
- [ ] Search is the search bar of the header.
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-router/references/search.md
- [ ] Search is debounced: the query key gets the text 300 ms after the last key, so one request goes out, not one for each key.
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-router/references/search.md (part "Debounced Search")
- [ ] Navigation is file routes of Expo Router.
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-router/SKILL.md
- [ ] Each route name is typed.
  → https://docs.expo.dev/router/reference/typed-routes.md
- [ ] A side nav is the drawer of Expo Router.
  → https://docs.expo.dev/router/advanced/drawer.md
- [ ] Tabs are native tabs.
  → https://docs.expo.dev/router/advanced/native-tabs.md
- [ ] A sheet that is its own screen (a form, a picker, a filter) is a route with `presentation: 'formSheet'`.
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-router/references/form-sheet.md
- [ ] A sheet that stays inside a screen (a panel over the content) is the `BottomSheet` of `@expo/ui`.
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-ui/SKILL.md
- [ ] A sheet whose content has its own navigation is `presentation: 'modal'`.
  → https://docs.expo.dev/router/advanced/modals.md
- [ ] The chat screen connects with the Cloudflare hooks `useAgent` and `useAgentChat`, over a WebSocket. The app passes `host`.
  → https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/client-sdk/index.md
- [ ] The parts of the chat screen (the message list, the card of a tool, the keyboard padding) follow the Expo example. Take the screen parts only, not its `useChat` over HTTP.
  → https://github.com/expo/examples/tree/master/with-router-ai

### The data

- [ ] One typed client (`hc`) calls the Worker. Only a queries file uses it.
  → https://hono.dev/docs/guides/rpc (part "Client")
- [ ] Each query is one `queryOptions` in the queries file of its feature.
  → https://tanstack.com/query/latest/docs/framework/react/guides/query-options.md
- [ ] Data is fetched again when the app returns to the front, when the network returns, and when a screen gets focus.
  → https://tanstack.com/query/latest/docs/framework/react/react-native.md
- [ ] The cache defaults are set one time, in the `QueryClient`.
  → https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults.md
- [ ] A write invalidates the queries that it changes.
  → https://tanstack.com/query/latest/docs/framework/react/guides/invalidations-from-mutations.md
- [ ] The next screen is prefetched where the person will go there.
  → https://tanstack.com/query/latest/docs/framework/react/guides/prefetching.md
- [ ] A write shows on the screen before the backend answers. When it fails, the old value comes back.
  → https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates.md
- [ ] Each screen has four states: loading, error, empty, content.
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-data-fetching/SKILL.md
- [ ] The loading state of a first load is a skeleton with the layout of the content, not a spinner.
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-design-system/references/native-slop.md

### Errors: which one shows where

- [ ] A wrong input: the message is at the field. See the input check above.
- [ ] A write fails: a short banner that does not block (the toast), and the old value comes back.
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-animation/RECIPES.md (recipe "Toast")
- [ ] A load fails and the screen has no content: the error is in the screen, with a retry. A refresh fails and old content exists: the content stays, with a small label. Both are in the four states above.
- [ ] An error that the code did not expect: the error page of the route, with a retry (`ErrorBoundary`).
  → https://docs.expo.dev/router/error-handling.md
- [ ] No network: a query waits and continues when the network returns.
  → https://tanstack.com/query/latest/docs/framework/react/guides/network-mode.md
- [ ] An error of a chat turn: in the chat, at the message, with a retry. See `mobile-agent`.
- [ ] An alert only for critical information that needs an action, for example a loss of data that cannot be undone.
  → https://developer.apple.com/design/human-interface-guidelines/alerts.md
- [ ] The text of an error says what happened and what the person can do. Never a code.

## `mobile-backend`

In the skill today:

- [x] The router, the service, the repository, one query for many rows, a transaction, the errors, what the code must not have, the checks, 5 evals.

Not in the skill yet:

- [ ] Each list query has an index for its `where` and its `order by`.
  → https://orm.drizzle.team/docs/indexes-constraints
- [ ] Search is PostgreSQL full-text search.
  → https://orm.drizzle.team/docs/guides/postgresql-full-text-search
- [ ] A list is in pages with a cursor. The sort order has a tie-breaker, so the order is unique.
  → https://orm.drizzle.team/docs/guides/cursor-based-pagination
- [ ] A page has a maximum size. A bigger request gets the maximum.
  → https://google.aip.dev/158
- [ ] The `where` of a list is built from the optional filters.
  → https://orm.drizzle.team/docs/operators
- [ ] Each query has the owner in its `where`. The owner is the user id of the session.
  → https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/
- [ ] Each rule on the data is a constraint in the database: unique, foreign key, not null.
  → https://www.postgresql.org/docs/current/ddl-constraints.html
- [ ] A repeated write makes no second row. A phone sends a request again after a lost connection.
  → https://docs.stripe.com/api/idempotent_requests
- [ ] A migration is made by the tool, and it is not changed after it ran.
  → https://orm.drizzle.team/docs/drizzle-kit-generate

## `mobile-agent`

The stack: the Cloudflare Agents SDK in the same Worker as the API. One Durable Object for each chat. The tools call the same services as the routes.

### How one message goes

The skill shows this first.

1. The phone opens a WebSocket to the Worker. Hono checks the session and passes the connection to the Durable Object of the chat.
2. The phone sends the message. The Durable Object stores it.
3. The Durable Object sends the instructions, the messages and the list of tools to the model.
4. The model answers with a tool call. No code of the app selects the tool.
5. The SDK checks the input against the schema and runs the tool.
6. The tool calls the service directly, in the same Worker. The service calls the repository.
7. The result goes back to the model. The loop ends when the model writes only text, or at the step limit.
8. Each piece goes to the phone as it occurs: the tool call, its result, the text.
9. A card in the chat is drawn by the app from the result of its tool. The model does not draw it.

### The agent

- [ ] The agent class is `AIChatAgent`, the stable class. One Durable Object for each chat.
  → https://raw.githubusercontent.com/cloudflare/agents/main/examples/ai-chat/src/server.ts
- [ ] The agent is connected to the Hono app with `agentsMiddleware()`.
  → https://raw.githubusercontent.com/cloudflare/agents/main/packages/hono-agents/README.md
- [ ] The Worker checks the session before a request reaches the agent.
  → https://developers.cloudflare.com/agents/runtime/routing/authentication/index.md
- [ ] The server chooses the chat object from the user id. The client never chooses it.
  → https://developers.cloudflare.com/agents/runtime/routing/custom-routing/index.md
- [ ] The model comes through `createAI` and AI Gateway.
  → https://developers.cloudflare.com/agents/models/ai-sdk/index.md
- [ ] One module reads `CHAT_MODEL` and `CHAT_MODEL_EFFORT` and makes the model. No other code names a model.
- [ ] The instructions are short. The general part is in `src/chat/`, and each feature adds its part (`<feature>.prompt.ts`).
  → https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents

### The tools

- [ ] A tool is a description, an input schema and one call of a service. It has no business rule and no query.
  → https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling
- [ ] The name, the inputs and the answer of a tool are written for the model.
  → https://www.anthropic.com/engineering/writing-tools-for-agents
- [ ] An error of a tool is an answer that tells the model what to change.
  → https://ai-sdk.dev/docs/ai-sdk-core/error-handling
- [ ] A write of a tool makes no second row. The rule is the one of `mobile-backend`.
- [ ] A write with a high impact asks the person first (`needsApproval` on the tool).
  → https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/chat-agents/index.md (part "Tool approval (human-in-the-loop)")
- [ ] One turn has a limit on its steps (`stopWhen`).
  → https://ai-sdk.dev/docs/agents/loop-control
- [ ] A tool gets the user from the server. It never gets the user from the model.
  → https://genai.owasp.org/llmrisk/llm062025-excessive-agency/

### The chat turn

- [ ] The reply is a stream. The person can stop it.
  → https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/chat-agents/index.md (part "Request cancellation")
- [ ] While a turn runs, the app shows it (`isStreaming`).
  → https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/autonomous-responses/index.md
- [ ] While a tool runs, the app shows the state of the tool, for example "Logging your meal".
  → https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-tool-usage
- [ ] A turn that stops before its end continues by itself.
  → https://raw.githubusercontent.com/cloudflare/agents/main/examples/resumable-stream-chat/src/server.ts
- [ ] A long chat: the stored messages and the messages that the model sees have separate limits (`maxPersistedMessages`, `pruneMessages()`).
  → https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/chat-agents/index.md (part "Storage management")
- [ ] A message that the agent starts (a reminder) is a scheduled task.
  → https://developers.cloudflare.com/agents/agent-class/schedule-tasks/index.md
- [ ] A reminder reaches a closed app as a push through Expo.
  → https://docs.expo.dev/push-notifications/overview.md

### The chat list and the messages: two stores

The list of chats is in Postgres. The messages are in the Durable Object.

- [ ] Each fact has one owner. No code writes one fact to the two stores in one step.
  → https://www.confluent.io/blog/using-logs-to-build-a-solid-data-infrastructure-or-why-dual-writes-are-a-bad-idea/
- [ ] Postgres owns the fact that a chat exists, and its user. The row is made first, and the name of the Durable Object is the id of the row.
  → https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/index.md
- [ ] The Durable Object owns the messages. Postgres has no copy of a message.
- [ ] The fields of the list that come from the messages (the title, the time of the last message) are a copy. After each turn, the agent sends the newest values to Postgres (`onChatResponse`).
  → https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/chat-agents/index.md (part "onChatResponse")
- [ ] The send is a queued task of the agent, with retries. The task is stored in the Durable Object and survives a restart.
  → https://developers.cloudflare.com/agents/agent-class/queue-tasks/index.md
- [ ] The update in Postgres is safe to repeat: it writes the newest state, and only when it is newer than the stored one.
  → https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html
- [ ] A delete of a chat removes the row in Postgres first. Then the messages are removed.

### The run

- [ ] Each turn has a trace with its request and its response. It is a built-in feature: configuration only, no hand-written span.
  → https://developers.cloudflare.com/agents/runtime/observability/tracing/index.md
- [ ] The model calls have a rate limit.
  → https://developers.cloudflare.com/ai-gateway/features/rate-limiting/index.md
- [ ] Nothing of the agent has an automatic test or an eval. The user tests it by hand with the trace.

## `mobile-tests`

- Two kinds of test only: a backend test and an end-to-end test.
- Three cases only: the happy path, the errors, the guardrails.
- No test of anything that needs a model.

- The two kinds, the three cases, behavior and not implementation, what a test replaces, a clear and fast test, the review checklist.

### A backend test

- [ ] A test sends a request to a route (`app.request`) and asserts the answer and the stored state.
  → https://hono.dev/docs/guides/testing
- [ ] The test runs in the Worker runtime.
  → https://developers.cloudflare.com/workers/testing/vitest-integration/write-your-first-test/index.md
- [ ] The test database is a PGlite server. No PostgreSQL is installed.
  → https://pglite.dev/docs/pglite-socket
- [ ] The Worker connects to it through the database binding, with no change of code.
  → https://developers.cloudflare.com/hyperdrive/configuration/local-development/index.md
- [ ] The fake of a third-party service and the clock of a test are test layers.
  → https://raw.githubusercontent.com/Effect-TS/effect/main/packages/vitest/README.md
- [ ] A test signs in with the Test Utils plugin. See "4. Sign-in".
- [ ] The guardrails of a route: an input that fails the check, a row of a different owner, a page size above the maximum, a repeated write.

### An end-to-end test

- [ ] The tool is Maestro. A test is a YAML file, and Maestro calls it a flow.
  → https://docs.maestro.dev/get-started/supported-platform/react-native.md
- [ ] One flow is one test of one scenario. The flows of a feature are in its `e2e/` folder.
  → https://docs.maestro.dev/maestro-flows/workspace-management/design-your-test-architecture/repository-configuration.md
- [ ] The app under test is a built app, not Expo Go.
  → https://docs.expo.dev/tutorial/cicd/e2e-tests.md
- [ ] The flows run on an Android emulator.
- [ ] A flow finds an element by its text. A `testID` only for an element that has no text.
  → https://docs.maestro.dev/maestro-flows/flow-control-and-logic/how-to-use-selectors.md
- [ ] A flow passes alone, in any order. It never uses the state of a different flow.
  → https://docs.maestro.dev/maestro-flows/workspace-management/sequential-execution.md
- [ ] A flow starts with a reset app (`launchApp` with `clearState: true`).
  → https://docs.maestro.dev/reference/commands-available/clearstate.md
- [ ] A flow makes its own data before it starts (`onFlowStart`).
  → https://docs.maestro.dev/maestro-flows/flow-control-and-logic/hooks.md
- [ ] The data goes in through the real routes of the Worker (`http.post`), never direct to the database.
  → https://docs.maestro.dev/maestro-flows/javascript/make-http-requests.md
- [ ] Each flow has its own user. Thus no delete between flows is necessary.
- [ ] The backend of a run is the real Worker on the PGlite server, with a fake for each third-party service.
- [ ] No flow sends a chat message.

## `mobile-ci`

- The CI runs on the machines of GitHub. When the credits are finished, it runs on the Mac.
- A run on the Mac never makes the Mac hang.

### What runs, and when

- [ ] A push runs only the tasks of what it changed (`turbo run --affected`). The checkout gets the full history.
  → https://turborepo.dev/docs/crafting-your-repository/constructing-ci.md
- [ ] The selection is by the `inputs` of each task (`affectedUsingTaskInputs`). The inputs are folders: `ui/` for the app, `api/` and `db/` for the Worker.
  → https://turborepo.dev/docs/reference/configuration.md
- [ ] On a GitHub machine, a task with no change comes from the cache (`actions/cache` with `.turbo`).
  → https://turborepo.dev/docs/guides/ci-vendors/github-actions.md
- [ ] On the Mac, the folder of the runner keeps the caches between runs (the checkout has `clean: false`).
  → https://raw.githubusercontent.com/actions/checkout/main/README.md
- [ ] The native build is made one time for each fingerprint. A push that changes only JavaScript repacks the old build.
  → https://docs.expo.dev/build-reference/repack.md
- [ ] The fingerprint is the cache key of the build.
  → https://docs.expo.dev/versions/latest/sdk/fingerprint.md
- [ ] The deploy workflow runs each task with no `--affected`, then it deploys.
- [ ] Bun installs the packages and runs the scripts.
  → https://bun.com/docs/guides/runtime/cicd.md
- [ ] Pushes that wait become one run of the newest commit. A run that started always ends (`concurrency` with `cancel-in-progress: false`).
  → https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency

### The two runners

- [ ] One repository variable selects the runner: `runs-on: ${{ vars.CI_RUNNER }}`. Its value is `ubuntu-latest` or `self-hosted`.
  → https://docs.github.com/en/actions/reference/workflows-and-actions/contexts
- [ ] The switch is one command and no commit: `gh variable set CI_RUNNER --body self-hosted`.
  → https://cli.github.com/manual/gh_variable_set
- [ ] The steps are the same on the two runners. One setup step reads `runner.environment` and does the differences.
- [ ] On a GitHub machine, the job permits KVM and then starts the Android emulator.
  → https://github.blog/changelog/2024-04-02-github-actions-hardware-accelerated-android-virtualization-now-available/
- [ ] The emulator of the CI has no window and its own port.
  → https://developer.android.com/studio/run/emulator-commandline
- [ ] Maestro runs the flows on the emulator of the CI (`--device`).
  → https://docs.maestro.dev/maestro-cli/maestro-cli-commands-and-options.md
- [ ] The runner on the Mac is a launchd service.
  → https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/configure-the-application
- [ ] The `ProcessType` of that service is `Standard`, not `Interactive`.
  → `man launchd.plist` (key `ProcessType`)
- [ ] On the Mac: one runner, one job at a time, one emulator.
- [ ] On the Mac, a build of the CI uses no Gradle daemon. A daemon keeps its memory after the build.
  → https://docs.gradle.org/current/userguide/gradle_daemon.html
- [ ] A job stops its emulator at its end, also after a step that failed (`if: always()`).
  → https://docs.github.com/en/actions/reference/workflows-and-actions/expressions
- [ ] On the Mac, a job starts its build and its emulator only when the memory pressure of the Mac is normal. A watch stops the build and the emulator when the pressure becomes critical. The `Standard` service gives back processor time. It gives back no memory: an emulator, a Gradle build and the work of the developer together filled the memory of a 16 GB Mac, and the Mac restarted.
- [ ] A run on the Mac uses nothing that the developer uses: its own database, emulator, ports and folder.
- [ ] A self-hosted runner only for a private repo.
  → https://docs.github.com/en/actions/reference/security/secure-use

### The deploy

- [ ] The Worker is deployed with the official action, after the migrations.
  → https://raw.githubusercontent.com/cloudflare/wrangler-action/main/README.md
- [ ] The store build of the app is made by Expo Build, started from the CI.
  → https://docs.expo.dev/build/building-on-ci.md
- [ ] A change of JavaScript only goes out with Expo Update.
  → https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/eas-update/SKILL.md
- [ ] The deploy asks Expo if the fingerprint has a build. A fingerprint with no build gets a store build. A fingerprint with a build gets an update. No file of the runner records it: a runner loses its files.
  → https://docs.expo.dev/eas/workflows/examples/deploy-to-production.md

### The hooks

- [ ] Git runs the hooks, with Lefthook. `bun install` installs them.
  → https://lefthook.dev/installation/node/
- [ ] A commit runs the lint and the type check. A fault stops the commit.
  → https://lefthook.dev/configuration/jobs/
- [ ] The message of a commit follows Conventional Commits, and it has no Claude attribution line.
  → https://commitlint.js.org/guides/local-setup.html
- [ ] A push runs the backend tests. The flows run in the CI only: a hook starts no emulator.
- [ ] No hook is skipped (`--no-verify`, `LEFTHOOK=0`).

## `mobile-review`

- The review is the last step before the push. It finds what the lint and the type check cannot find.
- The reviewer did not write the code. It changes no file.

### Who reviews

- [ ] The review runs in a separate agent of the plugin, with none of the conversation of the builder (`context: fork` with `agent`).
  → https://code.claude.com/docs/en/skills.md (part "Run skills in a subagent")
- [ ] The reviewer agent has only tools that read, and Bash.
  → https://code.claude.com/docs/en/sub-agents.md
- [ ] A hook of the plugin refuses each command of the reviewer that writes: an edit, a commit, a push. The check of the skills is permitted.
  → https://code.claude.com/docs/en/hooks.md
- [ ] A walk with no fault is a normal result. The reviewer reports a fault only when the words of an item name it.
  → https://code.claude.com/docs/en/best-practices.md

### What it reviews

- [ ] The diff of the feature: each commit that is not on `origin/main`, and each change that is not committed.
- [ ] Each mobile skill has a `## Review checklist`: only the rules of that skill that its check cannot hold. Each line is numbered and says when to reject.
- [ ] The rubric is the `## Review checklist` of each mobile skill whose files the diff touches. The reviewer loads that skill and checks each item against the changed files. The review skill repeats no rule of a different skill.
- [ ] The reviewer runs the check of the skills one time. It runs no flow, and it starts no emulator and no build.
- [ ] The design verdict: for each screen of the diff that has a design, the reviewer opens the picture of the design and the screenshot that the builder saved, as a pair, and gives its own verdict. A difference that a person can see is a fault. It is not a pixel check.
- [ ] The design check of the builder saves the screenshot of each screen at a fixed path, so that the reviewer finds it.
  → https://docs.maestro.dev/reference/commands-available/takescreenshot.md
- [ ] A screen with a design and no saved screenshot is a fault.
- [ ] With a feature checklist: each test line of the checklist has its test (a backend test or a flow). A line with no test is a fault, and a skipped test is a fault.

### The verdict

- [ ] One count line for each list, then one line for each fault: the file and the line, the item, and the change that corrects it. A pass is silent.
- [ ] The builder corrects each fault in one commit, then pushes. The reviewer never corrects one.

## Not run yet

- The app on a phone, and the Worker under `wrangler dev`, from the feature tree.
- The wait for the .zip with the marker file, in a real export. It passed on test files.
- The send of a form to the Worker, on the emulator. The form itself is proved there: the typed text, the message at the field, the picker, the form in steps.
- The chat hooks on a phone.
- A real model through AI Gateway, a real trace, the rate limit of the gateway, and a real push through Expo. The agent is proved in the Worker runtime with a mock model: a tool that calls its service, the approval, the step limit, the copy of the chat list to Postgres.
- A real Google ID token in the Worker. Better Auth is proved in the Worker runtime with a test user: a session, the owner of each row, a 401 with no session.
- Google sign-in on a phone.
- An end-to-end run on a phone or on iOS. The flows are proved on the Android emulator with a built app: the session from launch arguments, the data through the routes, each flow alone and in each order.
- Each workflow of the CI on GitHub, and a real job under the `Standard` service. The CI is proved on the Mac, outside a job: the selection of the tasks, the cache, the fingerprint, the store build or update decision with a fake Expo CLI, and the task `flows` on the emulator of the CI (no window, its own port, `--device`, the ports of the CI) with a repack and with a native build that uses no Gradle daemon. The gate is proved with a fake memory pressure. The watch stopped a real Gradle build and the emulator at a fake critical value, and no process was left.
- A real answer of the Expo CLI and of `gh` in the deploy and in the setup of the runner variable.
- The design steps of the pipeline in a real build, and the two steps of the push that find and watch the CI run on GitHub. The rest of the pipeline is proved by one real build on the test app, on the Android emulator: the planner wrote the checklist and the tracker from a spec with no design, and one builder session under the `/goal` command of the tracker found the mobile stack, read only the `mobile.md` of each pipeline skill, built the backend test-first and then the screen with one commit for each task, wrote 3 flows and ran the 5 flows of the project to 5 passes, started `mobile-review` one time, corrected its one fault in one commit, and pushed to `main` of a local remote through the hooks. The web path is proved with six tasks, each on the old plugin, on the commit that only moves the text, and on the new plugin: each task read only its `web.md`, loaded the same web skills and gave the same result. The review alone is proved with three new sessions on a project with 13 planted faults that pass the lint and the type check: each session ran the review in the reviewer agent, found each fault, reported no false fault and changed no file, and the hook refused each command of the reviewer that was not a read command. The path of the screenshot of the design check is proved by a run on the emulator.

## Open points

- The delete of a chat: which call removes the stored messages of a Durable Object is not checked.
