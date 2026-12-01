# Mobile skills: checklist

Started 2026-12-01. The user's words are the source of each line.

**What this file is for:** an agent reads it and creates or revamps each mobile skill from it. So each item names the official pages that the agent reads for the best practice. Each link was opened on 2026-12-01 and exists.

## 1. How a mobile skill is written

- [ ] The mobile skills use a different approach from the web skills. They are significantly smaller: the agents are more intelligent now.
- [ ] A skill shows the agent what to do. It does not tell.
- [ ] Each item of a skill has two parts: the rule in brief with its context, then a code sample.
- [ ] Each item conforms to the best practice that the tooling prescribes.
- [ ] Each rule that can legitimately and correctly be a lint rule is a lint rule.
- [ ] Do not overthink a skill. Keep it simple.

## 2. Types: the database is the single source of truth

The user's rule: the types go from the database to the backend to the UI. Each type is inferred from the table. When a shape changes, one place changes, and each other place gets the update.

- [ ] A table in `src/db/schema.ts` is the one place where a shape is written.
- [ ] The backend infers the row type from the table: `typeof todos.$inferSelect`. No row type is written by hand.
- [ ] The UI infers the type of an answer from the backend: `InferResponseType` of the Hono client. No type of an answer is written by hand.
- [ ] The type check fails in each place that a change of the table breaks, in the backend and in the UI.

Sources that support the rule:

- Drizzle, "Type API" (`$inferSelect`, `$inferInsert`): https://orm.drizzle.team/docs/goodies
- Drizzle, validation schemas made from a table (`createSelectSchema`): https://orm.drizzle.team/docs/zod and https://orm.drizzle.team/docs/effect-schema
- Hono, "RPC" (the client type comes from the server): https://hono.dev/docs/guides/rpc
- Create T3 App, "Typesafety Isn't Optional": "it improves our productivity and helps us ship fewer bugs." https://create.t3.gg/en/introduction
- Checked on 2026-12-01: the type of the client is inferred from the reference server, and it is inferred from the table.

Three limits from reputable sources. The types stay inferred; these are about which fields pass:

- [ ] **A route chooses the fields that go out.** It does not send each column of the row. The type of the answer is inferred from that choice.
  - Microsoft, Azure Architecture Center, "Web API design": "Avoid creating APIs that mirror the internal structure of a database. ... A client shouldn't be exposed to the internal implementation." and "This approach increases the attack surface and might result in data leakage." https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design
  - OWASP API3:2023: "Avoid using generic methods such as to_json() and to_string(). Instead, cherry-pick specific object properties you specifically want to return." https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/
  - Drizzle, "Partial select": https://orm.drizzle.team/docs/select
- [ ] **The input schema of a route names the fields that the client can set.** It is not the insert type of the table.
  - OWASP API3:2023: "avoid using functions that automatically bind a client's input into code variables, internal objects, or object properties (\"Mass Assignment\"). Allow changes only to the object's properties that should be updated by the client."
- [ ] **A column that the app reads is not renamed or removed in one step.** The type check finds each place in the repo. It does not find the app versions that are on phones already.
  - Google AIP-180: "Old clients must be able to work against newer servers". https://google.aip.dev/180

## 3. The structure of the repo: by feature

The user's rule of 2026-12-01: a feature is a folder, and everything that builds the feature is in that folder. The repo is one package. The app and the Worker are in it.

```
<repo>/
├── src/
│   ├── app/                              routes only. Each file is thin
│   │   ├── _layout.tsx
│   │   └── (tabs)/<route>.tsx            renders the screen of a feature
│   ├── features/
│   │   └── <feature>/                    everything of one feature
│   │       ├── ui/
│   │       │   ├── <feature>-screen.tsx
│   │       │   ├── <part>.tsx            one file for each part of the screen
│   │       │   ├── <feature>.queries.ts  the queries and mutations
│   │       │   └── cards/<card>.tsx      the chat cards of the feature
│   │       ├── api/
│   │       │   ├── <feature>.routes.ts
│   │       │   ├── <feature>.routes.test.ts
│   │       │   ├── <feature>.service.ts
│   │       │   ├── <feature>.tools.ts    the agent tools of the feature
│   │       │   └── <feature>.prompt.ts   the agent instructions on this feature
│   │       ├── db/
│   │       │   └── <feature>.repo.ts
│   │       ├── design/<Screen>.dc.html   the design of each screen of the feature, with its picture (<Screen>.png)
│   │       └── e2e/<scenario>.yaml       the end-to-end tests of the feature (Maestro calls a test a "flow")
│   ├── db/schema.ts                      each table. The single source of the types
│   ├── chat/                             the chat surface. It is not a feature
│   │   ├── ui/                           the chat screen, the composer, the map of the cards
│   │   ├── api/                          ChatAgent.ts, chat.prompt.ts, the routes of the chat list
│   │   └── db/                           the repository of the chat list
│   ├── server/                           the Worker entry: index.ts, runtime.ts, Db.ts
│   ├── components/                       UI that two features or more use
│   ├── api/client.ts                     the one typed client of the Worker
│   └── theme.ts
├── drizzle/                              the migrations
├── assets/
├── app.json, eas.json                    the Expo app
├── wrangler.jsonc, drizzle.config.ts     the Worker
├── .github/workflows/
└── package.json
```

The rules:

- [ ] A feature is a folder. Each file of a feature is in that folder.
- [ ] The chat is not a feature. It is a surface: a way to reach each feature, as the screens are.
  - `src/chat/` has only what is general: the chat screen, the composer, the agent class and the general instructions.
  - Each feature has its own part of the chat: its tools (`<feature>.tools.ts`), its instructions (`<feature>.prompt.ts`) and its cards (`ui/cards/`). The description of a tool is in the tool.
  - `src/server/index.ts` is the one file that names each feature. It gives the routes, the tools and the instructions of each feature to the app and to the agent.
- [ ] A route file is thin: it reads the route values and renders the screen of a feature. Expo Router makes each file in `src/app` a route, so no other file is there. https://docs.expo.dev/router/reference/src-directory.md
- [ ] A feature never imports from a different feature. When two features need a component, it moves to `src/components/`.
- [ ] A file in `ui/` imports Worker code only as a type (`import type`). A lint rule holds this. A normal import puts the database code into the app.

Proved on 2026-12-01 with a new Expo app (SDK 58) and the code of the reference Worker in one feature folder:

- The Worker builds (`wrangler deploy --dry-run`), and its bundle has no app code.
- The Android bundle of the app builds (`expo export`), and it has no Worker code.
- The types go from the table to the route to the screen. A wrong field name in the screen fails the type check.

Not run yet: the app on a phone, and the Worker under `wrangler dev`, from this tree.

The official Expo skill `expo-project-structure` puts files by type. This standard does not follow it: the user's rule is by feature.

## 4. Sign-in: Better Auth

The user's rule: sign-in with Google now; Apple and other popular providers later.

- [ ] **The library is Better Auth, not Auth.js**
  - Auth.js is "Authentication for the Web". Its list of frameworks has no Expo and no React Native. https://authjs.dev/getting-started/integrations
  - Auth.js is now a part of Better Auth, and its team says: "we strongly recommend new projects to start with Better Auth". https://better-auth.com/blog/authjs-joins-better-auth
  - Expo lists Better Auth with "first-class support for Expo": it "integrates smoothly with Expo". https://docs.expo.dev/develop/authentication.md
- [ ] **The server part, in the Worker**
  - Better Auth is mounted in the Hono app, and one middleware puts the session in the context of each request. https://better-auth.com/docs/integrations/hono.md
  - The tables of Better Auth are Drizzle tables, in `src/db/schema.ts`. https://better-auth.com/docs/adapters/drizzle.md
  - The Expo plugin of Better Auth is on the server and in the app. https://better-auth.com/docs/integrations/expo.md
  - The Workers page of Better Auth: https://better-auth.com/docs/guides/cloudflare.md
- [ ] **The app part**
  - The session is stored in `expo-secure-store`.
  - Google: the native Google SDK gives an ID token, and the app sends it to Better Auth (`authClient.signIn.social` with `idToken`). "only google, apple and facebook are supported for idToken signIn". Thus Apple later is the same code path. https://better-auth.com/docs/authentication/google.md
  - Each request of the one typed client carries the session: `authClient.getCookie()` in the header, with `credentials: "omit"`.
- [ ] **What the session gives to the other skills**
  - `mobile-backend`: the user id of the session is the owner in the `where` of each query.
  - `mobile-agent`: the Worker checks the session before a request reaches the agent, and the server chooses the chat object from the user id.
- [ ] **A test has a session with no sign-in screen**
  - Better Auth has a plugin for this, "Test Utils": "helpers for writing integration and E2E tests". `test.createUser`, `test.saveUser`, and `test.getAuthHeaders({ userId })`, which "Returns a `Headers` object with the session cookie set". https://better-auth.com/docs/plugins/test-utils.md
  - The plugin is in a test-only auth config, never in the production config: "the recommended setup is to keep `testUtils` out of your production auth config".
  - A backend test: make a user, get the headers, send the request with the headers.
  - An end-to-end test: the flow gets a session in `onFlowStart` with the HTTP client of Maestro ("useful for setting up test data, authenticating users"), and gives it to the app with the launch arguments of `launchApp`. https://docs.maestro.dev/reference/commands-available/launchapp.md
- [ ] **The app stores: Apple with Google**
  - Expo: "If you include "Sign in with Google," Apple may reject your app unless you also support "Sign in with Apple."" Thus Apple sign-in is necessary before a release in the App Store.
- Not run: all of this section. Three runs are necessary before the skill text: Better Auth in the Worker with the database client of each request (the Workers page says that an auth instance at module scope cannot hold a database pool, "even through Hyperdrive"); the Google sign-in on a phone; the session of an end-to-end test from the launch arguments.

## The six skills

- [ ] `mobile-ui`
- [ ] `mobile-backend`
- [ ] `mobile-agent`
- [ ] `mobile-tests`
- [ ] `mobile-review`
- [ ] `mobile-ci`

The plugin has a web part and a mobile part. The mobile skills are in `plugins/nstack/mobile/`.

## What `mobile-ui` covers

Standard is the UI functionality that all apps have or will need at some point. This list is about 80% of it.

The stack of the app: Expo SDK 58, Expo Router with native tabs, TanStack Query, Expo UI (`@expo/ui`) for native controls, the Hono client for the API.

Two sources apply to each item. The agent reads them first:

- The official Expo skills for agents: https://github.com/expo/skills (plugin `expo@claude-plugins-official`). `mobile-ui` does not repeat them. It names them.
- The Expo table from a web pattern to its native pattern: https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-web-to-native/references/native-patterns.md

### A screen is built from its design

The designs are in a design artifact (a design canvas). Each screen has a source file (`<Screen>.dc.html`: HTML with each exact value: color, size, space, font), and the canvas shows each screen as a picture.

- [ ] **The agent gets the two: the source file and a screenshot of the design**
  - The source file is the spec. The agent reads each value from it, and it does not estimate a value from a picture.
  - The screenshot shows the whole screen: the layout and the intent.
  - Each design is finished. But the canvas does not always store one screen in one file. Two screens that are almost the same share one file: the file of the second screen has no values, it only names the first file and a state (`<dc-import name="<Screen>" phase="...">`). Thus the agent reads the file of the screen and each file that it names. The picture shows the finished screen in that state.
  - Figma, "Introducing our Dev Mode MCP server": "a screenshot combined with Figma's code outputs performs better than either on their own." And of a screenshot alone: the tool "will spend a lot of time searching the codebase", and it cannot see which token a color is. https://www.figma.com/blog/introducing-figma-mcp-server/
  - Figma, "MCP server best practices", the required flow: the structured data first, then the screenshot, and "Only after you have both ... start implementation". https://help.figma.com/hc/en-us/articles/34855090823063-MCP-server-best-practices
  - OpenAI, "Turn Figma designs into code": the same order. "Start with `get_design_context`", then "Run `get_screenshot` for the exact variant before you start coding." https://developers.openai.com/codex/use-cases/figma-designs-to-code
  - Research, "Design2Code" (NAACL 2025): from a screenshot alone, the models "mostly lag in recalling visual elements from the input webpages and generating correct layout designs". Text added to the screenshot gave "significant improvement ... on most models". https://arxiv.org/abs/2403.03163
- [ ] **The developer gives the link of the artifact. The agent does all of the rest**
  - The developer makes the designs and gives the link. The developer does no click, no export and no download.
  - The skill has one script for this step. The agent runs it one time for a design, and again after a change of the design:
    1. Read the list of the files of the artifact, and download each source file (`project/*.dc.html`), `project/canvas.json` and the runtime file of the canvas (`artifact-type/dc-runtime.js`). The tool that reads an artifact does this with the link.
    2. Save the runtime file as `support.js` next to the source files. Each source file loads `./support.js`.
    3. Open each source file in a headless browser (Playwright) at the size that `canvas.json` gives for it (390 by 844 for a phone screen), and save a PNG.
    4. Put each source file and its PNG in the feature that has the screen: `<Screen>.dc.html` and `<Screen>.png`.
  - Why the agent draws the picture: the artifact stores no picture, and no tool returns one. The canvas makes its PNG export in the browser of a person, and that button needs a click.
  - The runtime file comes from the same version of the artifact as the source files. Thus the two always agree.
  - Proved by a run (2026-12-01) on three files: a plain file, a file with placeholders and conditions, and a file that names a second file and a state. Each picture was the full, correct screen.
  - Not run: all the screens of a design, and the script as a file of the skill with its own install of Playwright.
- [ ] **The values go through the theme**
  - A value of the design that is a token (a color, a space, a type size) comes from `src/theme.ts`, not from a number in the screen.
  - OpenAI, "Build responsive front-end designs": "When conflicts come up, it should prefer the repo's design-system tokens and only make minimal spacing or sizing adjustments". https://developers.openai.com/codex/use-cases/frontend-designs
  - Expo skill `expo-design-system`: https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-design-system/SKILL.md
- [ ] **The check: a screenshot of the built screen next to the screenshot of the design**
  - The agent builds the screen, takes a screenshot of it on the emulator, compares it with the design, lists the differences, and corrects them. It does this again until no difference is left.
  - Anthropic, "Best practices for Claude Code": a check that the agent can run is "A browser screenshot next to the mockup", and "ask Claude for *evidence*: the command it ran and its output, or the screenshot." https://code.claude.com/docs/en/best-practices
  - OpenAI, "Build responsive front-end designs": "Ask Codex to compare the implementation back to the screenshots, not just whether the page builds", and "expect a few rounds of adjustment".
  - Figma, the same best practices page: "Validate the final UI against the Figma screenshot for both look and behavior."
  - Expo skill `expo-design-system`: "After building or changing a screen, screenshot it and check it".
  - The screenshot on the emulator: Maestro, `takeScreenshot`. https://docs.maestro.dev/reference/commands-available/takescreenshot.md
- [ ] **The check is not a pixel check**
  - The design file is HTML. The app is native. The two never have the same pixels.
  - Expo skill `expo-web-to-native`: judge "content and behavior against the web original, not pixels (a nativized screen should look more native, not identical)". https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-web-to-native/SKILL.md
  - Figma, the same post: a screenshot is "more about what it tells us about design intent than it is a spec for the LLM to replicate one to one".
  - Thus Maestro `assertScreenshot` is not used for this check. It compares pixels with an older picture of the same app.
- [ ] **What a picture does not show**
  - OpenAI, "Build responsive front-end designs": "Use additional screenshots or short notes if they help clarify states that are not clear from one image." The states of a screen (empty, error, loading, a pressed control) each need a design file or a line in the spec.
- [ ] **The design files of a feature are in the feature**
  - `src/features/<feature>/design/<Screen>.dc.html`, with `<Screen>.png` next to it. The design files of the chat surface are in `src/chat/design/`.
  - A source file that two features or more import (for example a bar of tabs) is in `src/components/design/`.

### The parts of an app

- [ ] **Forms**
  - Expo UI `TextInput`: https://docs.expo.dev/versions/latest/sdk/ui/universal/textinput.md
  - Expo UI `FieldGroup` (rows of fields): https://docs.expo.dev/versions/latest/sdk/ui/universal/fieldgroup.md
  - Expo UI `Picker`: https://docs.expo.dev/versions/latest/sdk/ui/universal/picker.md
  - Expo, "Keyboard handling": https://docs.expo.dev/guides/keyboard-handling.md
  - TanStack Query, "Mutations" (the send of a form): https://tanstack.com/query/latest/docs/framework/react/guides/mutations
  - Expo skill `expo-data-fetching`, "Saves preserve work": https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-data-fetching/SKILL.md
  - Expo gives the controls of a form (the three components above). It gives no form logic: the values, the check of the input, the errors, the send. The index of the Expo docs has no page on it (read 2026-12-01).
  - The form logic is TanStack Form. "TanStack Form is headless and it should support React Native out-of-the-box without needing any additional configuration." https://tanstack.com/form/latest/docs/framework/react/guides/react-native.md
  - The check of the input is a Standard Schema. TanStack Form "natively supports all libraries following the Standard Schema specification", and it names Effect/Schema. The routes of the backend write their input check as the same kind of schema. https://tanstack.com/form/latest/docs/framework/react/guides/validation.md
  - When the check runs. Apple, "Entering data": "Dynamically validate field values. ... When you verify values as soon as people enter them — and provide feedback as soon as you detect a problem — you give them the opportunity to correct errors right away." https://developer.apple.com/design/human-interface-guidelines/entering-data.md
  - Not run: TanStack Form in an Expo app.
  - Gap: no page of the tooling gives a form in steps. The Expo table names `PagerView` for onboarding pages.
- [ ] **Cursor based pagination**
  - TanStack Query, "Infinite Queries": https://tanstack.com/query/latest/docs/framework/react/guides/infinite-queries
  - React Native `FlatList` (`onEndReached`): https://reactnative.dev/docs/flatlist
  - React Native `RefreshControl` (pull to refresh): https://reactnative.dev/docs/refreshcontrol
  - The Expo table: a long list is `FlashList` or `FlatList`, not the `List` of Expo UI.
  - The backend side is in `mobile-backend`.
- [ ] **Filters**
  - TanStack Query, "Query Keys" (each filter value is in the key): https://tanstack.com/query/latest/docs/framework/react/guides/query-keys
  - TanStack Query, "Paginated / Lagged Queries" (the old list stays while the new one loads): https://tanstack.com/query/latest/docs/framework/react/guides/paginated-queries
  - TanStack Query, "Placeholder Query Data": https://tanstack.com/query/latest/docs/framework/react/guides/placeholder-query-data
- [ ] **Search**
  - Expo skill `expo-router`, "search.md" (the search bar of the header): https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-router/references/search.md
  - Expo Router, "Stack" (`headerSearchBarOptions`): https://docs.expo.dev/router/advanced/stack.md
  - React, `useDeferredValue` (no request for each key): https://react.dev/reference/react/useDeferredValue
  - The data side is the same as Filters.
- [ ] **Navigation**
  - Expo Router, "Core concepts": https://docs.expo.dev/router/basics/core-concepts.md
  - Expo Router, "Navigating between pages": https://docs.expo.dev/router/basics/navigation.md
  - Expo Router, "Common navigation patterns": https://docs.expo.dev/router/basics/common-navigation-patterns.md
  - Expo Router, "Stack": https://docs.expo.dev/router/advanced/stack.md
  - Expo Router, "Typed routes": https://docs.expo.dev/router/reference/typed-routes.md
  - Expo skill `expo-router`: https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-router/SKILL.md
- [ ] **A side nav**
  - Expo Router, "Drawer": https://docs.expo.dev/router/advanced/drawer.md
- [ ] **A bottom sheet**
  - Expo Router, "Modals", part "Form sheet presentation": https://docs.expo.dev/router/advanced/modals.md
  - Expo skill `expo-router`, "form-sheet.md": https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-router/references/form-sheet.md
  - Expo UI `BottomSheet`: https://docs.expo.dev/versions/latest/sdk/ui/universal/bottomsheet.md
  - Expo gives the two ways, and Expo says which one is for what:
    - The sheet is its own screen (a form, a picker, a filter, a share): a route with `presentation: 'formSheet'`. Expo skill `expo-animation`: "A bottom sheet that is its own screen | `presentation: 'formSheet'` — it's a real UISheetPresentationController, free and correct", and "A short interruption: picker, filter, share | `presentation: 'formSheet'` with detents". https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-animation/SKILL.md
    - The sheet stays inside a screen (the details of a pin on a map, a panel over the content): the `BottomSheet` component of `@expo/ui`. Expo skill `expo-ui`: "use this for map pin details, action sheets, detail panels". https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-ui/SKILL.md
    - The content has its own navigation: `presentation: 'modal'`. Expo skill `expo-animation`, RECIPES: "Android form sheets can't host native headers or nested stacks. Keep the sheet's content a single screen; if it needs its own navigation, use `presentation: 'modal'` instead."
- [ ] **A chat composer, and the chat screen around it**
  - Checked on 2026-12-01: Expo has no chat component. Expo UI has no message list, no message and no composer. The parts are built from primitives. Expo gives one official example and one rule.
  - Expo example `with-router-ai`, "AI chat app with Expo Router". It has `chat.tsx`, `user-message.tsx`, `tool-cards.tsx` (a card for each tool) and `keyboard-padding.tsx`: https://github.com/expo/examples/tree/master/with-router-ai
  - AI SDK, "Expo Quickstart" (`useChat` in an Expo app, and the polyfills that a phone needs): https://ai-sdk.dev/docs/getting-started/expo
  - AI SDK, "Chatbot Tool Usage" (a part of a tool is drawn as UI): https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-tool-usage
  - Expo skill `expo-web-to-native`, "false-friends.md": a stream over HTTP needs `expo/fetch`, because the `fetch` of React Native "can't read a streaming response body". https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-web-to-native/references/false-friends.md
  - Cloudflare Agents, "Chat agents" (`useAgentChat`): https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/chat-agents/index.md
  - Cloudflare Agents, "Client SDK": https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/client-sdk/index.md
  - Expo, "Keyboard handling": https://docs.expo.dev/guides/keyboard-handling.md
  - Expo, `react-native-keyboard-controller`: https://docs.expo.dev/versions/latest/sdk/keyboard-controller.md
  - The primitives: Expo UI `TextInput` for the composer, React Native `FlatList` for the messages.
  - **The correct implementation:** the Cloudflare hooks `useAgent` and `useAgentChat`, the same code as in a browser, over a WebSocket. One difference: the app passes `host`, because a phone has no page address.
    - Cloudflare, "Client SDK": "Connect to agents from any JavaScript runtime".
    - The socket library of the hook (`partysocket`) lists React Native as a platform, and it has code for React Native. https://github.com/cloudflare/partykit/tree/main/packages/partysocket
    - Checked on 2026-12-01 in the published client code (`agents` 0.34.1, `@cloudflare/ai-chat` 0.12.3, `partysocket` 1.3.0): no use of `document`, `localStorage` or other parts that only a browser has. `window` is read only for the default `host`.
    - Not run on a phone yet. The client uses the globals `EventTarget` and `crypto.randomUUID`. `partysocket` ships `partysocket/event-target-polyfill` for a runtime that has no `EventTarget`. The first run on a phone shows if a polyfill is necessary.
  - The Expo example and the AI SDK page use `useChat` over HTTP. That way is not for this stack. Take from the example only the screen parts: the message list, the tool cards and the keyboard padding.
  - What the person sees while the agent works, and the card of a tool, are items of `mobile-agent`. The screen side of both is here.
  - The agent side is in `mobile-agent`.
- [ ] **Tabs**
  - Expo Router, "Native tabs": https://docs.expo.dev/router/advanced/native-tabs.md
  - Expo Router, "JavaScript tabs": https://docs.expo.dev/router/advanced/tabs.md
  - Expo skill `expo-router`, "tabs.md": https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-router/references/tabs.md

### The data

- [ ] **Data fetching**
  - Hono, "RPC" (the typed client `hc`, `parseResponse`): https://hono.dev/docs/guides/rpc
  - TanStack Query, "React Native" (online state, app focus, screen focus): https://tanstack.com/query/latest/docs/framework/react/react-native
  - TanStack Query, "Query Options": https://tanstack.com/query/latest/docs/framework/react/guides/query-options
  - TanStack Query, "Query Functions": https://tanstack.com/query/latest/docs/framework/react/guides/query-functions
  - Expo Router, "Handle screen focus": https://docs.expo.dev/router/reference/focus-handling.md
  - Expo skill `expo-data-fetching`: https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-data-fetching/SKILL.md
  - Checked on 2026-12-01: a typed client, query options and mutation options pass the type check against the reference server (`docs/mobile-reference-server`). Two facts from that check: a date arrives as a string, and an input that fails the check of the backend answers with a 400 that has no `message`.
- [ ] **Caching**
  - TanStack Query, "Important Defaults": https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
  - TanStack Query, "Caching Examples": https://tanstack.com/query/latest/docs/framework/react/guides/caching
  - TanStack Query, "Query Invalidation": https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation
  - TanStack Query, "Invalidations from Mutations": https://tanstack.com/query/latest/docs/framework/react/guides/invalidations-from-mutations
  - TanStack Query, "Prefetching": https://tanstack.com/query/latest/docs/framework/react/guides/prefetching
- [ ] **Optimistic updates**
  - TanStack Query, "Optimistic Updates": https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates
- [ ] **Empty states**
  - Expo skill `expo-data-fetching`, "Every Screen Has Four States": https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-data-fetching/SKILL.md
  - React Native `FlatList` (`ListEmptyComponent`): https://reactnative.dev/docs/flatlist
- [ ] **Error states: a toast or an error page, which one is suitable for what, and how to recover**
  - Expo Router, "Error handling and loading states" (an `ErrorBoundary` for a route, with retry): https://docs.expo.dev/router/error-handling.md
  - Expo skill `expo-data-fetching` (a refresh that fails keeps the old content, with an error that does not block, and a retry): https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-data-fetching/SKILL.md
  - TanStack Query, "Query Retries": https://tanstack.com/query/latest/docs/framework/react/guides/query-retries
  - TanStack Query, "Network Mode" (no network): https://tanstack.com/query/latest/docs/framework/react/guides/network-mode
  - The Expo table: a toast of the web is a native banner with a haptic.
  - Expo skill `expo-animation`, recipe "Toast": https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-animation/RECIPES.md
  - The rule, from Apple. Apple, "Feedback": "The most effective feedback tends to match the significance of the information to the way it's delivered." https://developer.apple.com/design/human-interface-guidelines/feedback.md
    1. **A wrong input: the message is at the field.** Apple, "Entering data": feedback "as soon as you detect a problem". No toast and no alert.
    2. **A write fails (a mutation): a short message that does not block, and the old value comes back.** This is the toast (on a phone: a banner with a haptic). The person can do the action again. Apple, "Feedback": "people typically expect their action or task to succeed, they only need to know when it doesn't."
    3. **A screen cannot load and has nothing to show: the error is in the screen, with a retry.** Expo Router `ErrorBoundary` with `retry`.
    4. **A refresh fails and old content exists: the content stays, with a small label that does not block.** Apple, "Alerts": "you could show cached or placeholder data and a nonintrusive label that describes the problem." The Expo skill `expo-data-fetching` says the same.
    5. **An error that the code did not expect (a crash of a screen): the error page of the route, with a retry.** Expo Router `ErrorBoundary`.
    6. **An error of a chat turn: in the chat, at the message, with a retry.** The item is in `mobile-agent`, "A turn that stops before its end".
    7. **An alert only for critical information that needs an action**, for example a loss of data that cannot be undone. Apple, "Alerts": "Avoid using an alert merely to provide information. ... prefer finding an alternative way to communicate it within the relevant context." https://developer.apple.com/design/human-interface-guidelines/alerts.md
  - The text of an error. Apple, "Alerts": "Avoid writing a title that doesn't convey useful information — like "Error" or "Error 329347 occurred"". Say what happened and what the person can do.
  - Apple has no toast component, and Expo has none. The banner is built one time, from the Expo recipe above.
- [ ] **Skeleton screens**
  - Expo skill `expo-data-fetching` (a skeleton for a slow first load with a known layout): https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-data-fetching/SKILL.md
  - Expo skill `expo-design-system`, "native-slop.md", item "The Spinner Blink": https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-design-system/references/native-slop.md
  - Expo Router, "Error handling and loading states", part "Loading states with Suspense fallback": https://docs.expo.dev/router/error-handling.md
  - TanStack Query, "Suspense": https://tanstack.com/query/latest/docs/framework/react/guides/suspense
  - Gap: Expo has no skeleton component. The skill shows one.

## What `mobile-backend` covers

In the skill today (released in nstack 2.6.0):

- [x] The router
- [x] The service
- [x] The repository
- [x] One query for many rows
- [x] A transaction
- [x] Errors: an expected error, a defect, an error of a third-party service
- [x] What the code must not have
- [x] The check: the type check, the Effect check, the lint (28 rules), unused code, copied code
- [x] Evals: 5 cases

Standard in each backend, named by the user, not in the skill yet:

- [ ] **Indexing**
  - PostgreSQL, "Indexes": https://www.postgresql.org/docs/current/indexes.html
  - PostgreSQL, "Using EXPLAIN" (proof that a query uses the index): https://www.postgresql.org/docs/current/using-explain.html
  - Drizzle, "Indexes & Constraints": https://orm.drizzle.team/docs/indexes-constraints
- [ ] **Search**
  - PostgreSQL, "Full Text Search": https://www.postgresql.org/docs/current/textsearch.html
  - PostgreSQL, `pg_trgm` (search with part of a word): https://www.postgresql.org/docs/current/pgtrgm.html
  - Drizzle, "PostgreSQL full-text search": https://orm.drizzle.team/docs/guides/postgresql-full-text-search
- [ ] **Cursor based pagination**
  - Drizzle, "Cursor-based pagination": https://orm.drizzle.team/docs/guides/cursor-based-pagination
  - Google AIP-158, "Pagination": https://google.aip.dev/158
- [ ] **Filters**
  - Drizzle, "Filter and conditional operators": https://orm.drizzle.team/docs/operators
  - Drizzle, "Select" (a `where` built from optional filters): https://orm.drizzle.team/docs/select

Agreed on 2026-12-01, each with its source and its impact. Not in the skill yet:

- [ ] **A sort order with a tie-breaker.** Part of cursor based pagination.
  - Source: PostgreSQL, "LIMIT and OFFSET": "When using LIMIT, it is important to use an ORDER BY clause that constrains the result rows into a unique order. Otherwise you will get an unpredictable subset of the query's rows." Drizzle, "Cursor-based pagination": "cursor should be unique and sequential. If you need to order by a non-unique and non-sequential column, you can use multiple columns for cursor."
  - Impact: without it, a page repeats a row or misses a row.
- [ ] **A maximum page size.** Part of cursor based pagination.
  - Source: Google AIP-158: "If the user specifies page_size greater than the maximum permitted by the API, the API should coerce down to the maximum permitted page size." OWASP API4:2023: an API is vulnerable with no limit on the "Number of records per page to return in a single request-response".
  - Impact: one request can read a full table. The Worker runs out of time or memory.
- [ ] **Each query has the owner in its `where`.** The owner is the user id of the session. See "4. Sign-in".
  - Source: OWASP API1:2023: "Every API endpoint that receives an ID of an object, and performs any action on the object, should implement object-level authorization checks."
  - Impact: "data disclosure to unauthorized parties, data loss, or data manipulation" (OWASP).
- [ ] **Constraints in the database: unique, foreign key, not null.**
  - Source: PostgreSQL, "Constraints": "If a user attempts to store data in a column that would violate a constraint, an error is raised." A foreign key "maintains the referential integrity between two related tables".
  - Impact: the rule holds for each writer, also when the code has a bug.
- [ ] **A repeated write makes no second row.** The most important one for a phone.
  - Source: Stripe, "Idempotent requests": "if a connection error occurs, you can safely repeat the request without risk of creating a second object". Google AIP-155: "In the event of a network failure, the client can retry the request, and the server can detect duplication and ensure that the request is only processed once." TanStack Query, "Mutations": "If mutations fail because the device is offline, they will be retried in the same order when the device reconnects."
  - Impact: the same record is stored twice, and the totals are wrong.
- [ ] **Migrations: made by the tool, and not changed after they ran.**
  - Source: Drizzle, "generate": "Based on json differences it will generate SQL migrations". Drizzle, "migrate": "Based on previously applied migrations it will decide which new migrations to run."
  - Impact: a migration that is changed after it ran does not run again, so the database and the code differ.
  - Limit: "not changed after they ran" is a conclusion from how the tool works. The Drizzle page does not say those words.

Not added:

- **Two edits of one row at the same time.** RFC 9110 has `If-Match` "to prevent accidental overwrites when multiple user agents might be acting in parallel on the same resource". Google AIP-154 makes it optional: "If the user does not send an etag value at all, the service should permit the request." The impact is only for two writers of one row at the same time. Add it when an app has that.

Links:

- PostgreSQL: https://www.postgresql.org/docs/current/queries-limit.html and https://www.postgresql.org/docs/current/ddl-constraints.html
- Drizzle: https://orm.drizzle.team/docs/guides/cursor-based-pagination, https://orm.drizzle.team/docs/drizzle-kit-generate, https://orm.drizzle.team/docs/drizzle-kit-migrate
- Google: https://google.aip.dev/158, https://google.aip.dev/155, https://google.aip.dev/154
- OWASP: https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/ and https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/
- Stripe: https://docs.stripe.com/api/idempotent_requests
- RFC 9110: https://www.rfc-editor.org/rfc/rfc9110
- TanStack Query: https://tanstack.com/query/latest/docs/framework/react/guides/mutations

## What `mobile-agent` covers

Standard is the functionality that each chat agent has or will need at some point.

The stack of the agent: the Cloudflare Agents SDK in the same Worker as the API, connected to the Hono app with `hono-agents`. One Durable Object for each chat. The model comes through `createAI` and AI Gateway. The tools call the same services as the router.

Two sources apply to each item. The agent reads them first:

- The official Cloudflare skill for agents: https://github.com/cloudflare/skills (skill `agents-sdk`, plugin `cloudflare@claude-plugins-official`). `mobile-agent` does not repeat it. It names it.
- Cloudflare Agents, "Chat agents" (`AIChatAgent`): https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/chat-agents/index.md

Nothing of the agent is proved yet. The reference server (`docs/mobile-reference-server`) has no agent.

### How the pieces work

The skill shows this picture first. Each item below is one part of it.

The pieces:

- **The Durable Object** is one small server for one chat. It holds the messages of that chat and the open connection to the phone. The agent loop runs inside it.
- **The model** reads and decides. It cannot touch the database.
- **A tool** is a function that the model can ask for. It has a name, a description and an input schema.
- **A service** is the business code. The API routes use it, and the tools use the same one.

One message, from start to end:

1. The phone opens a WebSocket to the Worker. Hono checks the sign-in and passes the connection to the Durable Object of that chat. The work of Hono ends here.
2. The phone sends the message on that WebSocket. The Durable Object stores it.
3. The loop starts. The Durable Object sends three things to the model: the instructions, the messages, and the list of tools.
4. The model decides. It reads the tool descriptions and answers with a tool call. No code of the app selects the tool.
5. The SDK checks the input against the schema and runs the tool.
6. The tool calls the service directly. It is a function call in the same Worker. It does not go through Hono or HTTP. The service calls the repository, and the repository writes to Postgres.
7. The result goes back to the model. The model calls a second tool or writes the reply. The loop ends when the model writes only text, or at the step limit.
8. Each piece goes to the phone on the WebSocket as it occurs: the tool call, its result, then the text.
9. The Durable Object stores the final message.

A card in the chat: the model does not draw it. The tool returns the data of the saved entry. That data arrives in the message as a part with a type. The app shows a text part as text, and it shows the part of a tool as its card.

The data of a card is the result of its tool. A "data part" is only for data that comes from no tool, for example a progress indicator (Cloudflare, "Chat agents", part "Data parts").

Source of the steps: Cloudflare, "Chat agents", part "How it works", and its tool samples (`streamText`, `tools`, `stopWhen`).

### The agent

- [ ] **The agent class, and its connection to the Hono app**
  - Cloudflare, "Chat agents": https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/chat-agents/index.md
  - Cloudflare, "Think", part "Think vs AIChatAgent": https://developers.cloudflare.com/agents/harnesses/think/index.md
  - Cloudflare, "Add to an existing project" (`agentsMiddleware()` of `hono-agents`): https://developers.cloudflare.com/agents/getting-started/add-to-existing-project/index.md
  - The `hono-agents` package: https://github.com/cloudflare/agents/tree/main/packages/hono-agents
  - Cloudflare example `ai-chat`: https://github.com/cloudflare/agents/tree/main/examples/ai-chat
  - Durable Objects, "Rules of Durable Objects" (one object for each unit, for example a chat): https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/index.md
  - Cloudflare gives two base classes for a chat agent. The standard uses `AIChatAgent`: it is the stable one. The code makes the model call itself (about 15 lines), and the class stores the messages and does the stream, the stop and the resume.
  - The second class, `Think`, does more with less code, but Cloudflare lists it as "Think (Experimental)". https://developers.cloudflare.com/agents/harnesses/index.md
  - The standard uses stable parts only. When Cloudflare removes the Experimental tag, this item is read again.
- [ ] **Sign-in before the agent**
  - Cloudflare, "Authentication": "Check the caller in your Worker, before the request reaches the Durable Object." https://developers.cloudflare.com/agents/runtime/routing/authentication/index.md
  - Cloudflare, "Custom routing" (the server chooses the object, not the client): https://developers.cloudflare.com/agents/runtime/routing/custom-routing/index.md
  - The session comes from Better Auth. See "4. Sign-in".
- [ ] **The model**
  - Cloudflare, "AI SDK" (`createAI`, a fallback model, errors): https://developers.cloudflare.com/agents/models/ai-sdk/index.md
  - Cloudflare, "Calling LLMs": https://developers.cloudflare.com/agents/concepts/calling-llms/index.md
  - The rule of the stack: one module reads `CHAT_MODEL` and `CHAT_MODEL_EFFORT`. No other code names a model.
- [ ] **The instructions of the agent (the system prompt)**
  - Anthropic, "Effective context engineering for AI agents": "the smallest possible set of high-signal tokens". https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
  - Cloudflare, "Context": https://developers.cloudflare.com/agents/concepts/context/index.md

### The tools

- [ ] **A tool: a description, an input schema, and a call of a service**
  - AI SDK, "Tool Calling": the input schema "is consumed by the LLM, and also used to validate the LLM tool calls". https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling
  - Cloudflare, "Chat agents", part "Server-side tools".
  - Cloudflare, "Tools": https://developers.cloudflare.com/agents/concepts/tools/index.md
  - The rule of the stack: a tool calls the same service as the router. A tool has no business rule and no query.
  - Gap: no official page shows an Effect service called from a tool. It is not proved.
- [ ] **Which tools, and how each is named and answers**
  - Anthropic, "Writing effective tools for agents": https://www.anthropic.com/engineering/writing-tools-for-agents
  - Anthropic, "Building effective agents": "Change the arguments so that it is harder to make mistakes." https://www.anthropic.com/engineering/building-effective-agents
  - Anthropic, context engineering: "One of the most common failure modes we see is bloated tool sets".
- [ ] **An error of a tool**
  - Anthropic, "Writing effective tools for agents": error answers "clearly communicate specific and actionable improvements, rather than opaque error codes or tracebacks".
  - AI SDK, "Error Handling": https://ai-sdk.dev/docs/ai-sdk-core/error-handling
  - The rule of the stack: one place converts the errors to HTTP answers and to tool answers.
- [ ] **A write of a tool makes no second row**
  - Cloudflare, "Actions", part "Idempotency and the action ledger": "Use a stable domain identifier — never a timestamp, request id, or random value." https://developers.cloudflare.com/agents/harnesses/think/actions/index.md
  - Cloudflare, "Durable recovery" (a turn runs again after a stop): https://developers.cloudflare.com/agents/harnesses/think/recovery/index.md
  - Gap: the ledger is only in `Think`, and it is Experimental. With `AIChatAgent` the service must make the repeated write safe. That is the same rule as in `mobile-backend`.
- [ ] **Approval by the person before a write with a high impact**
  - Cloudflare, "Chat agents", part "Tool approval (human-in-the-loop)".
  - Cloudflare, "Human-in-the-loop patterns": https://developers.cloudflare.com/agents/concepts/agentic-patterns/human-in-the-loop/index.md
  - OWASP LLM06:2025, "Excessive Agency": "require a human to approve high-impact actions before they are taken". https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
  - The setting is `needsApproval` on the tool, as the Cloudflare page shows. The Cloudflare chat package does the pause and sends the question to the app.
  - AI SDK names a newer setting (`toolApproval`) and says of the older one: "Existing code still works". The installed Cloudflare chat package (0.12.3) has `needsApproval` and does not have `toolApproval`. Thus the standard follows Cloudflare. When the Cloudflare page changes, this item changes.
- [ ] **A limit on the steps of one turn**
  - AI SDK, "Loop Control" (`stopWhen`): the default limit "is a safety measure to prevent runaway loops that could result in excessive API calls and costs". https://ai-sdk.dev/docs/agents/loop-control
- [ ] **What a tool can touch**
  - OWASP LLM06:2025: "Limit the permissions that LLM extensions are granted to other systems to the minimum necessary".
  - OWASP LLM01:2025, "Prompt Injection": "handle these functions in code rather than providing them to the model". https://genai.owasp.org/llmrisk/llm01-prompt-injection/
  - The rule that follows: a tool gets the user from the server. It never gets the user from the model.

### The chat turn

- [ ] **The reply as a stream, a stop, and a second message during a turn**
  - Cloudflare, "Chat agents", parts "Request cancellation" and "`messageConcurrency`".
  - Cloudflare, "Client SDK": https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/client-sdk/index.md
  - The screen side is in `mobile-ui`.
- [ ] **What the person sees while the agent works**
  - The turn runs: Cloudflare, "Autonomous responses": "Use `isStreaming` for most UI concerns (disabling the send button, showing a loading indicator)." https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/autonomous-responses/index.md
  - A tool runs: the part of the tool has a state before it has a result. The app shows that state, for example "Logging your meal". AI SDK, "Chatbot Tool Usage": https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-tool-usage
  - A long tool gives status before its result: AI SDK, "Tool Calling", part "Preliminary Tool Results": https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling
  - A status that is not stored: Cloudflare, "Chat agents", part "Transient parts with `onData`".
  - The turn recovers after a stop: the agent sends a status "so clients can show a \"recovering…\" indicator instead of looking frozen". Cloudflare, "Chat agents", part "Recovering status on the client".
  - The screen side is in `mobile-ui`.
- [ ] **A turn that stops before its end**
  - Cloudflare, "Chat agents", parts "Stream recovery" and "Resumable streaming": "Durable recovery is always on."
  - Cloudflare, "Durable execution with fibers": https://developers.cloudflare.com/agents/agent-class/durable-execution/index.md
  - Cloudflare example `resumable-stream-chat`: https://github.com/cloudflare/agents/tree/main/examples/resumable-stream-chat
  - Cloudflare, "Retries": https://developers.cloudflare.com/agents/agent-class/retries/index.md
  - The rule of the stack: each call has one owner of its retries.
- [ ] **The messages of a chat, and a long chat**
  - Cloudflare, "Chat agents", part "Storage management": the stored messages (`maxPersistedMessages`) and what the model sees (`pruneMessages()`) "are independent".
  - Cloudflare, "Sessions": https://developers.cloudflare.com/agents/runtime/capabilities/sessions/index.md
  - Cloudflare, "Limits": https://developers.cloudflare.com/agents/platform/limits/index.md
  - Gap: the list of chats is in Postgres, and the messages are in the Durable Object. No official page says how the two stay the same.
- [ ] **Data for the screen that is not text, for example a receipt card**
  - The card is drawn from the result of its tool. Cloudflare, "Chat agents", part "Server-side tools".
  - Data that comes from no tool, for example progress: Cloudflare, "Chat agents", part "Data parts".
- [ ] **A message that the agent starts, for example a reminder**
  - Cloudflare, "Autonomous responses": https://developers.cloudflare.com/agents/agent-class/communication-channels/chat/autonomous-responses/index.md
  - Cloudflare, "Schedule tasks": https://developers.cloudflare.com/agents/agent-class/schedule-tasks/index.md
  - Expo, "Push notifications": https://docs.expo.dev/push-notifications/overview.md
  - Gap: the Cloudflare page on push is for a browser. A push to a phone goes through Expo.

### The run

- [ ] **A trace of each turn, with its request and its response, for debug**
  - The user's rule of 2026-12-01: the agent has no automatic test and no eval. The user tests it by hand. Thus each turn must have a trace that shows what the agent got and what it did.
  - Cloudflare, "Tracing": "Agent tracing helps you understand what an agent did at every turn, including its model calls, tool runs, and approval requests." And: "A turn is one request to an agent and its response." https://developers.cloudflare.com/agents/runtime/observability/tracing/index.md
  - The trace is a feature of the Cloudflare Agents SDK. No span and no log line is written by hand. The work is configuration only.
  - Checked on 2026-12-01: the published package `agents` 0.34.1 has `agents/observability/ai` with `wrapAISDK`. The package `@cloudflare/ai-chat` 0.12.3 makes no spans itself, so `AIChatAgent` needs the wrap.
  - Step 1: set `observability.traces.enabled` to `true` in the Wrangler configuration.
  - Step 2, with direct AI SDK calls: wrap the AI SDK one time with `wrapAISDK(ai, { storeMessages: true, storeTools: true })` from `agents/observability/ai`. Each call gives the name of the agent, the agent ID and the conversation ID.
  - Step 2, with `Think`: set `storeMessages = true` and `storeTools = true` on the agent class. Think makes the spans itself.
  - The messages and the tool data are not stored by default. Without `storeMessages` and `storeTools`, a trace has the times and the tokens but not the request and the response.
  - Where to read it: the Agents tab of the Cloudflare dashboard. "Session replay" shows the messages, the reasoning and the tool calls of a chat. "Trace" shows each operation of one turn with its time.
  - The same page: "Only record payloads that are safe to store."
  - The raw request and the raw response of each model call are also in the AI Gateway log: "Each log can include the prompt, response, provider, timestamp, status, token usage, cost, duration". Logs are on by default. https://developers.cloudflare.com/ai-gateway/observability/logging/index.md
- [ ] **Cost and use: a rate limit**
  - AI Gateway, "Rate limiting": "to prevent excessive costs and suspicious activity". https://developers.cloudflare.com/ai-gateway/features/rate-limiting/index.md

## What `mobile-tests` covers

Two kinds of test only: a backend test and an end-to-end test. Three cases only: the happy path, the errors and the guardrails. No component test and no unit test of a function.

Nothing of the agent has an automatic test: no test of a tool, no test of a chat turn, no fake model, no eval. This is the user's rule of 2026-12-01. The user tests the agent by hand, and each turn has a trace (an item of `mobile-agent`).

In the skill today (`plugins/nstack/mobile/test-standards/SKILL.md`, the base of `mobile-tests`). These rules are the same in each stack:

- [x] The two kinds of test
- [x] The three cases
- [x] Behavior, not implementation
- [x] What a test replaces: our own code is never replaced, the database is the test database, a third-party service is its fake, the clock is set by the test
- [x] A clear test, a fast test, and the ways a test goes wrong
- [x] The review checklist of a test

Sources of those rules. The exact words for each rule are in `docs/test-standards-sources.md`:

- "Software Engineering at Google", chapters 11 to 14: https://abseil.io/resources/swe-book/html/toc.html
- Kent Beck, "Test Desiderata": https://kentbeck.github.io/TestDesiderata/

Not in the skill yet: the setup of the mobile stack. Nothing of it is proved in a production app. The reference server has no tests, because tests are for production code only.

### A backend test

It sends a request to an entry point, then it asserts the answer and the stored state.

- [ ] **A request to a route**
  - Hono, "Testing" (`app.request`): https://hono.dev/docs/guides/testing
  - Hono, "Testing Helper" (`testClient`, a typed client for a test): https://hono.dev/docs/helpers/testing
- [ ] **The test runs in the Worker runtime**
  - Cloudflare, "Vitest integration": "Runs tests in a local Workers runtime" and "Implements isolated per-test-file storage". https://developers.cloudflare.com/workers/testing/vitest-integration/index.md
  - Cloudflare, "Write your first test": https://developers.cloudflare.com/workers/testing/vitest-integration/write-your-first-test/index.md
  - Checked on 2026-11-30: the package is `@cloudflare/vitest-plugin`. It supports Vitest 4.1 and Vitest 5.
- [ ] **The test database: a PGlite server, through the database binding**
  - Decided on 2026-12-01. PGlite is PostgreSQL in one npm package. No PostgreSQL is installed on the Mac or on a GitHub machine, and the two have the same version.
  - The server is the official package `@electric-sql/pglite-socket`: "A TCP server that allows PostgreSQL clients to connect to a PGlite database instance." https://pglite.dev/docs/pglite-socket
  - The Worker does not change. It connects through the Hyperdrive binding with the same driver as in production. Cloudflare, Hyperdrive, "Local development" (`localConnectionString`): https://developers.cloudflare.com/hyperdrive/configuration/local-development/index.md
  - PGlite does not run inside the Worker. Its docs name "the browser, Node.js and Bun", and not the Workers runtime. Thus it runs as a server next to the Worker. https://pglite.dev/docs/about
  - The database is in memory, so each run starts with a new database. The run applies the migrations.
  - Proved on 2026-12-01 with the reference Worker under `wrangler dev` (PGlite 0.6.1, which is PostgreSQL 19.0): the migrations of Drizzle, a write, a read, one transaction, a 404, and 8 requests at the same time (`--max-connections=10`).
  - Not run yet: a Vitest test in the Worker runtime on the PGlite server. The earlier proof of such a test was on a local PostgreSQL 17 (2026-11-30).
  - The docs of the server say: "not all use cases are guaranteed to work". If a query of the app fails on it, that is found by the first test of that query.
  - The rule: a real PostgreSQL engine. Never a fake of a repository, never a mock of a query. "Software Engineering at Google", chapter 13: "engineers should prefer to use real implementations". https://abseil.io/resources/swe-book/html/ch13.html
- [ ] **The fake of a third-party service**
  - The rule is in the skill: one service has one fake, and each test uses that fake.
  - Effect, `@effect/vitest` (`layer(...)` gives the fake to a block of tests): https://github.com/Effect-TS/effect/tree/main/packages/vitest
- [ ] **The clock that the test sets**
  - Effect, `@effect/vitest`: test services "such as `TestClock`".
- [ ] **The three cases of a route**
  - The happy path: the answer and the stored state.
  - The errors: each expected error of the service, with its status.
  - The guardrails: an input that fails the check, a row of a different owner, a page size above the maximum, a repeated write.
  - Source: the user's rule of 2026-11-30, and the items of `mobile-backend` in this file.

### An end-to-end test

It uses the built app through its screens, as a person does. The tool is Maestro (decided on 2026-12-01).

- [ ] **The tool: Maestro**
  - Maestro docs, the index of each page: https://docs.maestro.dev/llms.txt
  - Maestro, "React Native": "Maestro tests the final bundled binary" and no package is added to the app. https://docs.maestro.dev/get-started/supported-platform/react-native.md
  - Maestro, "Run your first test with the Maestro CLI": https://docs.maestro.dev/maestro-cli/run-your-first-test-with-the-maestro-cli.md
  - Maestro, "Maestro MCP Server" (a coding agent writes, runs and debugs a flow): https://docs.maestro.dev/get-started/maestro-mcp.md
  - Expo, "Run E2E tests with Maestro on Expo Workflows": https://docs.expo.dev/tutorial/cicd/e2e-tests.md
- [ ] **One flow file is one test of one scenario**
  - Maestro, "Best Practices: Structuring your Test Suite": "A Flow should test a single user scenario". https://maestro.dev/blog/maestro-best-practices-structuring-your-test-suite
  - Maestro, "Repository configuration" (the flows are in the repo of the app. Here: in `src/features/<feature>/e2e/`): https://docs.maestro.dev/maestro-flows/workspace-management/design-your-test-architecture/repository-configuration.md
- [ ] **The app under test is a built app, not Expo Go**
  - Expo, the tutorial above: the `e2e-test` profile in `eas.json` "creates an unsigned APK for Android and a simulator build for iOS".
  - Maestro, "React Native": "When testing with Expo Go, you cannot use `launchApp` with a custom `appId`".
  - The flows run on an Android emulator. The development machine has one (API 34).
  - Why not iOS: a flow needs a simulator, and the iOS Simulator is a part of Xcode. Xcode is not necessary to write the app or to release it. The app is one codebase, so the flows on Android test the same screens.
- [ ] **A test finds an element as a person does: by its text**
  - Maestro, "How to use Selectors", part "Best practices": "Prioritize User-Visible Text", and "Use IDs for Stability: For icons, images, or apps supporting multiple languages". https://docs.maestro.dev/maestro-flows/flow-control-and-logic/how-to-use-selectors.md
  - So: text first. A `testID` only for an element that has no text.
  - React Native, "Accessibility" (`accessibilityLabel`, `testID`): https://reactnative.dev/docs/accessibility
- [ ] **The backend of an end-to-end run**
  - The rule is in the skill: the real Worker on the test database, and a fake for each third-party service.
  - The Worker runs on the same PGlite server as the backend tests, through the database binding.
  - No flow sends a chat message, so no model is in the run.
- [ ] **Each flow starts from a known state**
  - The rule: a flow passes alone, in any order, on a device that was reset. It never uses the state that a different flow left.
  - Maestro, "Sequential execution": "By default, Maestro executes Flows in a non-deterministic order", "Each Flow should be able to run on a completely reset device", and "Do not rely on one Flow leaving the app in a specific state for the next one." https://docs.maestro.dev/maestro-flows/workspace-management/sequential-execution.md
  - "Software Engineering at Google", chapter 11: "a test should contain all of the information necessary to set up, execute, and tear down its environment", and tests "should not rely on a shared database". https://abseil.io/resources/swe-book/html/ch11.html
  - The state on the device: the flow starts with `launchApp` and `clearState: true`. On iOS it adds `clearKeychain: true`. Maestro, `launchApp`: https://docs.maestro.dev/reference/commands-available/launchapp.md and `clearState`: https://docs.maestro.dev/reference/commands-available/clearstate.md
  - The data in the backend: the flow makes its own data in the `onFlowStart` hook. A script (`runScript`) sends requests (`http.post`) to the real routes of the Worker. Maestro, "Hooks": https://docs.maestro.dev/maestro-flows/flow-control-and-logic/hooks.md
  - Maestro, "Make HTTP requests": "A common pattern is to use the API to seed test data before executing UI interactions", because setup through the screens is "slow and flaky". https://docs.maestro.dev/maestro-flows/javascript/make-http-requests.md
  - The data goes in through the routes, never direct to the database. "Software Engineering at Google", chapter 14: a direct write "might bypass triggers and checks performed by the actual binaries". https://abseil.io/resources/swe-book/html/ch14.html
  - No flow shares a row with a different flow: each flow makes its own user, and each row has an owner. Thus no delete between flows is necessary, and flows can run at the same time. How a flow makes its user and its session: see "4. Sign-in".
  - The database of a run is new: the run makes it and applies the migrations before the first flow.
- [ ] **Which tests a screen gets: the three cases, through the screens**
  - The happy path of each flow of the spec, each error that a person can cause, and each guardrail that a person can meet.
  - Not the chat: a flow that needs an answer of the model gets no end-to-end test.
  - Source: the user's rules of 2026-11-30 and 2026-12-01.
- [ ] **Where the tests run on each push.** The Maestro CLI runs the flows on the runner of the CI, on an Android emulator. The item is in `mobile-ci`.

Not part of the standard: Expo, "Unit testing with Jest" and "Testing configuration for Expo Router". They are component tests and unit tests. Also not part: the `e2e` framework of Expo, "Using e2e", and the mock model of AI SDK, "Testing".

How a test signs in, in a backend test and in an end-to-end test: see "4. Sign-in", item "A test has a session with no sign-in screen".

## What `mobile-ci` covers

The user's rules of 2026-12-01:

- The CI runs on the machines of GitHub. When the credits are finished, it runs on the Mac of the developer.
- The switch between the two is one step.
- A run on the Mac never makes the Mac hang. The browser and each other app in use keep their speed. A run that is much slower on the Mac is not acceptable.
- A push runs only the checks and the tests of what it changed. All tests run before a deploy.
- The tools are the fastest that exist.

Nothing of this section is proved by a run of a workflow, because the app has no repo yet. The one part that is measured is the priority of the Mac service.

### What runs, and when

- [ ] **A push runs only the tasks of what it changed**
  - This is the practice of Google. "Software Engineering at Google", chapter 23: "we typically limit presubmit tests to just those for the project where the change is happening." And: "Our general rule of thumb is: only fast, reliable ones. You can accept some loss of coverage on presubmit, but that means you need to catch any issues that slip by on post-submit". https://abseil.io/resources/swe-book/html/ch23.html
  - The tool: Turborepo with `--affected`. Turborepo, "Constructing CI": "You can use the `--affected` flag to only run tasks that have changes", and "CI/CD pipelines are a perfect place to use `--affected`". https://turborepo.dev/docs/crafting-your-repository/constructing-ci.md
  - The same page: the checkout needs the history. "With `actions/checkout`, set `filter: blob:none` and `fetch-depth: 0`." If the history is too short, "all packages will be considered changed".
  - The flag `affectedUsingTaskInputs` makes the selection by task: "a task is only selected if the changed files match its `inputs` configuration". https://turborepo.dev/docs/reference/configuration.md
  - Each task (format, lint, types, backend tests, end-to-end tests) is a Turborepo task with its `inputs`. The repo is one package, so the `inputs` are folders: `ui/` for the app, `api/` and `db/` for the Worker. Thus a push that changes only the Worker starts no build of the app.
- [ ] **A task with no change comes from the cache**
  - On a GitHub machine: `actions/cache` with the folder `.turbo`. Turborepo, "GitHub Actions": https://turborepo.dev/docs/guides/ci-vendors/github-actions.md
  - On the Mac: the folder of the runner keeps `node_modules`, the Turborepo cache and the Gradle cache between runs (the checkout has `clean: false`). GitHub, "Self-hosted runners": they "Don't need to have a clean instance for every job execution." https://docs.github.com/en/actions/concepts/runners/self-hosted-runners
  - GitHub gives 10 GB of cache for each repo. https://docs.github.com/en/billing/concepts/product-billing/github-actions
- [ ] **The native build is made one time for each fingerprint**
  - A native build is the slowest step. A push that changes only JavaScript does not need a new one.
  - Expo, "Repack app", part "Use cases": "CI optimization: Build native once per fingerprint, then repack the JS bundle on every subsequent PR to cut wait times from minutes to seconds." https://docs.expo.dev/build-reference/repack.md
  - Expo, "Expo Fingerprint" (`npx @expo/fingerprint`, a hash of the native side of the project): https://docs.expo.dev/versions/latest/sdk/fingerprint.md
  - The APK is in the cache with the fingerprint as its key. Same fingerprint: `npx @expo/repack-app --platform android --source-app <the APK>`. New fingerprint: a new release build (`npx expo run:android --variant release`, Expo CLI: https://docs.expo.dev/more/expo-cli.md).
  - Repack is for tests only. The same page: "use repack for internal testing ... and use Expo Update to deliver JS changes to production users".
- [ ] **All tests run before a deploy**
  - "Software Engineering at Google", chapter 23: "As CD builds RCs, it will run larger tests against the entire candidate." And, after a change is in: "we use TAP to asynchronously run all potentially affected tests, including larger and slower tests."
  - The deploy workflow runs each task with no `--affected`, then it deploys.
- [ ] **The tools of a run**
  - Bun installs the packages and runs the scripts. Bun, "Install and run Bun in GitHub Actions" (the official action `oven-sh/setup-bun`): https://bun.com/docs/guides/runtime/cicd.md
  - The checks are the same commands as the git hooks: format, lint (oxlint), types, the backend tests (Vitest in the Worker runtime), the end-to-end tests (Maestro). The versions are in `docs/mobile-skills-checklist.md`.
- [ ] **Many pushes at the same time**
  - On the machines of GitHub there is no queue: the runs of different pushes go at the same time. GitHub, "Actions limits": the free plan permits 20 jobs at the same time. https://docs.github.com/en/actions/reference/limits
  - On the Mac one runner takes one job at a time, so the pushes wait. The workflow has a `concurrency` group for the branch, with `cancel-in-progress: false`.
  - GitHub, "Control the concurrency of workflows and jobs": "By default, any existing `pending` job or workflow in the same concurrency group will be canceled and the new queued job or workflow will take its place." https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency
  - The effect: a run that started always ends. The pushes that wait become one run, of the newest commit. That commit contains the older commits, so one run checks them all.
  - This is the batch method of Google. "Software Engineering at Google", chapter 23: the CI system "falls back to batching related changes together, which reduces the total number of unique tests to be run".
  - A builder session waits for the run of the newest commit that contains its commit. It does not wait for a run of its own commit.
  - `cancel-in-progress: true` is not used on `main`: it stops a run that a different push started.
  - The queue of GitHub for pull requests ("merge queue") does the same for a repo that uses pull requests: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue

### The two runners

- [ ] **One repository variable selects the runner**
  - The job has `runs-on: ${{ vars.CI_RUNNER }}`. The value is `ubuntu-latest` or `self-hosted`.
  - GitHub, "Contexts": the `vars` context is permitted in `jobs.<job_id>.runs-on`, and the page has the example `runs-on: ${{ vars.RUNNER }}`. https://docs.github.com/en/actions/reference/workflows-and-actions/contexts
  - The switch is one command and no commit: `gh variable set CI_RUNNER --body self-hosted`. The way back: `gh variable set CI_RUNNER --body ubuntu-latest`. https://cli.github.com/manual/gh_variable_set
  - GitHub does not switch by itself. GitHub, "GitHub Actions billing": "After the included amount is consumed, additional usage is billed to your account." The free plan includes 12 USD of use each month.
  - A self-hosted runner has no charge. The same page lists "Self-hosted runners" as free.
  - A job never uses a macOS machine of GitHub. A minute there is 0.062 USD, and a minute on Linux is 0.006 USD. https://docs.github.com/en/billing/reference/actions-runner-pricing
  - 12 USD is 2,000 minutes on a Linux machine with 2 cores.
- [ ] **The steps are the same on the two runners. The differences are in one setup step**
  - The setup step reads `runner.environment`. GitHub, "Contexts": its values are `github-hosted` and `self-hosted`.

  | Part | On a GitHub machine (Linux) | On the Mac |
  | --- | --- | --- |
  | Android emulator | The step permits KVM, makes a virtual device and starts it | A virtual device for the CI only, with no window, on its own port |
  | Caches | `actions/cache` | The folder of the runner |
  | Processor time | All of the machine | A service with light limits, so an app in use stays in front |

  - The database is the same on the two runners: the run starts a PGlite server on its own port (see `mobile-tests`). No PostgreSQL is installed.
  - No service container and no Docker.
  - The emulator on a GitHub machine: GitHub changelog of 2024-04-02, "Hardware accelerated Android virtualization now available": the Linux machines with 2 processors can use it, and the job must "add the runner user to the KVM user group". https://github.blog/changelog/2024-04-02-github-actions-hardware-accelerated-android-virtualization-now-available/
  - The Android SDK is in the image (`ANDROID_HOME`), so no third-party action is necessary.
  - The emulator flags: Android, "Start the emulator from the command line": `-no-window` ("useful when running the emulator on servers that have no display"), `-port`, `-no-audio`, `-no-boot-anim`. https://developer.android.com/studio/run/emulator-commandline
  - Maestro: the install command and the flag `--device` that selects the emulator of the CI. https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli.md and https://docs.maestro.dev/maestro-cli/maestro-cli-commands-and-options.md
- [ ] **A run on the Mac never makes the Mac hang: the service is a `Standard` service**
  - The runner is a launchd service. GitHub, "Configuring the self-hosted runner application as a service": `./svc.sh install`. https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/configure-the-application
  - The file that `svc.sh` writes has `ProcessType` `Interactive`. The macOS manual (`man launchd.plist`) says of `Interactive`: such jobs "run with the same resource limitations as apps, that is to say, none". Thus a run competes with the apps of the developer as an equal.
  - The same manual, `Standard`: "the system will apply light resource limits to the job, throttling its CPU usage and I/O bandwidth."
  - The setting: `ProcessType` is `Standard` in the file of the service in `~/Library/LaunchAgents`. Each process of a job gets the limit of the service.
  - Measured on 2026-12-01 on the development machine (Apple M2 Pro, 6 performance cores and 4 efficiency cores). The CI was a load of 10 processes in a launchd service.
  - "App in use" is a small piece of work each 20 ms, as a UI does. "Heavy work" is 6 processes with a fixed quantity of work.

  | `ProcessType` of the service | App in use, median | Heavy work | Speed of the CI |
  | --- | --- | --- | --- |
  | No CI run | 5.7 ms | 4.65 s | |
  | `Interactive` (what `svc.sh` writes) | 10.6 ms | 10.1 to 11.1 s | 100% |
  | `Standard` | 4.5 ms | 5.4 to 5.8 s | 63% |
  | `Background` | 5.3 ms | 4.8 to 5.2 s | 9% |

  - `Standard` keeps an app in use at its speed, and the CI keeps about two thirds of its speed. `Background` is not used: the CI is about 11 times slower.
  - Also measured, and not used: `Interactive` with `Nice` 20 (heavy work 11.4 to 12.5 s), and `taskpolicy -c utility` (CI speed 27%).
  - The measure used a processor load only. A real job is not measured.
  - `ProcessType` does not limit memory, and a lack of memory also makes a Mac hang. The Mac has 16 GB. Thus one runner service, one job at a time, and one emulator.
- [ ] **A run on the Mac uses nothing that the developer uses**
  - The database: the PGlite server of the run, in memory, on its own port. Never the development database.
  - The emulator: a virtual device for the CI only, on its own port (`-port`). Never the device that the developer has open.
  - The Worker of the end-to-end run: its own port.
  - The files: the folder `_work` of the runner. Never the checkout of the developer.
  - The tools: `oven-sh/setup-bun` puts Bun in the tool folder of the runner. It does not change the tools of the developer.
- [ ] **The end-to-end tests run on Android**
  - A Linux machine of GitHub and the Mac each run an Android emulator. No run needs Xcode or a macOS machine of GitHub.
  - If end-to-end tests on iOS become necessary: Expo runs Maestro on an iOS Simulator on its own machines. Expo, "Pre-packaged jobs", part "Maestro" (Expo tags it as alpha): https://docs.expo.dev/eas/workflows/pre-packaged-jobs.md
- [ ] **A self-hosted runner only for a private repo**
  - GitHub, "Secure use reference": "self-hosted runners should almost never be used for public repositories on GitHub, because any user can open pull requests against the repository and compromise the environment." https://docs.github.com/en/actions/reference/security/secure-use

### The deploy

- [ ] **The Worker**
  - Cloudflare, "GitHub Actions": "Cloudflare provides an official action for deploying Workers" (`cloudflare/wrangler-action`). The secrets are `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/index.md
  - The migrations run before the deploy (an item of `mobile-backend`).
- [ ] **The app**
  - The store build is made by Expo Build. Expo, "Trigger builds from CI": `npx eas-cli build --platform all --non-interactive --no-wait`, with the token in `EXPO_TOKEN`. "You are not billed for CI execution time while Expo Build performs the build." https://docs.expo.dev/build/building-on-ci.md
  - A change of JavaScript only goes out with Expo Update. Expo skill `eas-update`: https://github.com/expo/skills/blob/main/plugins/expo/skills/eas-update/SKILL.md
  - Expo skill `eas-app-stores`: https://github.com/expo/skills/blob/main/plugins/expo/skills/eas-app-stores/SKILL.md
  - The iOS build is made by Expo Build, on the machines of Expo. Xcode on the Mac is not necessary.

### What the CI of the earlier project has, and what is taken from it

Taken:

- The runner as a launchd service, and a time limit on the job.
- The folder of the runner keeps `node_modules` and the Turborepo cache (`clean: false`).
- One Turborepo run for all checks, and the flag `affectedUsingTaskInputs`.

Not taken:

- `runs-on: self-hosted` is fixed in the file. A switch needs a commit.
- The service is `Interactive`. The file limits the workers by hand (`TURBO_CONCURRENCY: 3`), and the measure above shows that other work is still slowed.
- The run has no `--affected`, and no `actions/cache`. On a GitHub machine each run starts from zero.
