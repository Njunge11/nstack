---
name: web-structure
description: Owns the feature folder tree and every file-placement rule for the Next.js + tRPC + Drizzle stack. Use when creating a file, starting a feature, deciding where a component, service, module, test, end-to-end flow or design source file lives, or restructuring existing code into shape.
---

# Structure

One tree, one authority. Every file the stack produces has a
place defined here.

**Structure never comes from existing code.** Do not scan the
codebase for "how things are organized here" and imitate it.
Code that predates this skill is often organized wrong, and
imitation compounds it. When an existing file disagrees with this
tree, the file is wrong. Place new work correctly, and raise the
mismatch as restructuring work (a step checklist), never as a
precedent.

## The feature tree

A feature is a folder. The schema is central.

```
features/<feature>/
  checklists/NN-<slug>.md    ← the feature's build checklists, written by the planner
  api/
    <feature>.router.ts      ← entry: tRPC. The resource → router map; the only file that names every resource router
    <name>.tool.ts           ← the body of one eve tool (only if an agent runs this feature)
    <resource>.router.ts     ← one resource's procedures, with their input schemas and their composition (deps)
    <resource>.schema.ts     ← an input schema a client form also validates with; imports only zod (only if a form shares one)
    <concern>.service.ts     ← one concern the feature decides (create, publish, reads, …); named for the feature only when the feature has one concern
    __fixtures__/            ← shared test setup and scripted fakes (only if two test files share them)
    __tests__/
      <resource>.router.test.ts
      <concern>.service.test.ts
  db/
    <resource>.repo.ts       ← one row set
    __tests__/
      <resource>.repo.test.ts
  mcp/
    <feature>.tool.ts        ← entry: MCP tool (only if the feature has one)
  workflows/                 ← entry: durable workflow (only if the feature has one)
    <name>/
      index.ts               ← workflow function
      steps.ts               ← step functions
  machine/<name>.states.ts   ← the feature's workflow states (only if an agent runs this feature)
  ui/
    <feature>-page.tsx       ← the composed page tree
    <part>.tsx               ← one file per anatomy part
    columns.tsx              ← data-table columns (if the feature has a table)
    search-params.ts         ← the route's shared nuqs parsers module
    cards/<card>/            ← chat surfaces only: one card per streamed part or per form a state's meta names; props in, never the snapshot
    use-<action>.ts          ← a card's mutation hook; calls this feature's router, which moves the stage through the service
                               (no __tests__/ here: a screen is proved by its end-to-end flow)
db/schema/
  <domain>.ts                ← one file per domain (users.ts, orders.ts, billing.ts)
app/<route>/
  page.tsx                   ← thin: parse params, prefetch, compose from features/<feature>/ui
  layout.tsx
  loading.tsx
  error.tsx
components/ui/               ← the kit, plus app-wide compound components
                               (Panel, RichTextEditor)
agent/                       ← only if the app has an eve agent: the agent's own code, shared by every channel
  agent.ts                   ← the agent definition (wired once)
  instructions.md            ← system instructions; instructions/<name>.ts for a dynamic one
  channels/<name>.ts         ← one eve channel with its auth walk (wired once); eve names the file (eve, slack, twilio, …)
  hooks/<name>.ts            ← one observer per event
  tools/<tool_name>.ts       ← entry: eve agent tool; composes a feature's api/<name>.tool.ts
  lib/                       ← the only folder under agent/ that eve accepts for your own code: .ts modules, no .tsx and no React
    machine/<name>/          ← the conversation's machine: setup and root
    thread/                  ← the conversation: advance, restore, the reader, the stage's tools, its repos
    <concern>/               ← the parts every tool shares, one folder per concern (model, caller, transcript, auth)
channels/<name>/             ← one channel's surface (web, whatsapp, …)
  api/<resource>.router.ts   ← the channel's entry points; each calls agent/lib/thread/ or a feature's service
  ui/                        ← the shell, the composer, the transcript and the channel-only cards (text, file, error)
    cards/index.ts           ← the part-type → card map; the only file that names every card, its own and every feature's
    <part>.tsx               ← reads the stored snapshot through agent/lib/thread's reader and draws the feature card the state's meta names
evals/                       ← the developer's: no agent writes, runs or requires an eval
  evals.config.ts
  tools/<tool_name>.eval.ts
```

At the repo root, outside every app:

```
packages/db/src/schema/
  <domain>.ts                ← a table that more than one app uses; a table of one app stays in that app's db/schema/
packages/e2e/                ← the end-to-end suite (e2e/ at the root of a repo with one app); the `e2e-tests` skill owns its files
  flows/<app>/<flow>.spec.ts ← one file per flow of an app: its steps, failure paths and edge cases
  screens/screens.spec.ts    ← compares each route of SCREENS with its design
  support/                   ← the app table, the sign-in setup, the inbox reader, the design check
docs/designs/
  <Screen>.dc.html           ← the source file of one design: the standard for that screen
  canvas.json                ← each design's title, app and size
```

## Placement rules

1. **Route files are thin.** `app/` holds `page.tsx` (parse
   params → prefetch → compose), `loading.tsx`, `error.tsx`, and
   layouts — nothing else. Feature logic never lives under
   `app/`.
2. **Feature UI lives in the feature.** One file per anatomy
   part, named for the part. The page tree composes them.
3. **Two features need it → it graduates to the kit level**
   (`components/ui/`). A feature never imports another feature's
   `ui/`.
4. **Backend tests live in `__tests__/`** beside the code they
   test. The `ui/` branch has no tests of its own: an end-to-end
   flow in the e2e package proves a screen, one file per flow,
   in the folder of the app that shows it.
5. **The backend branches** (`api/`, `db/`, schema placement)
   follow `trpc-backend-standards`; the `ui/` branch
   follows the `frontend-standards` skill. This skill owns only where
   things live.
6. **The agent owns the conversation; a feature owns its workflow.**
   One conversation runs every feature's workflow in turn. So the
   machine's setup and root live in `agent/lib/machine/<name>/`, and
   the code that stores and moves a conversation lives in
   `agent/lib/thread/`. A feature's own states file lives in
   `features/<feature>/machine/<name>.states.ts` and plugs into
   the root. The `state-machines` skill owns the files' contents.
7. **eve fixes the tool path.** An eve tool lives at
   `agent/tools/<tool_name>.ts`, never in the feature folder,
   because eve registers that directory and names the tool after
   the file. The body it runs lives in its feature's
   `api/<name>.tool.ts`, beside the services it calls; the entry
   file only composes it. Eve reads only the named folders under
   `agent/`; everything else there is plain code under `lib/`. A
   folder of your own beside them, such as `agent/machine/`, makes
   `eve info` print an `unsupported-directory` diagnostic. eve
   compiles `agent/lib/` as authored modules, and it accepts only
   `.ts`, `.js`, `.mts`, `.cts`, `.mjs` and `.cjs`: no `.tsx`, so no
   React component, context or hook lives there. What the chat's
   UI shares across channels (a provider every card reads, a chat
   layout) lives in `components/ui/`; a type both sides import may
   stay in `agent/lib/<concern>/` as a `.ts` file.
8. **A channel receives and draws.** `channels/<name>/` holds one
   channel's routers and screens and nothing that decides a
   stage; every channel calls the same `agent/` code. Its card
   map imports each feature's `ui/cards/`. A feature never
   imports a channel. A feature's card never reads the stage:
   the channel screen reads the snapshot and picks the card.
9. **A router is a map of resource routers.** `<feature>.router.ts`
   merges one `<resource>.router.ts` per resource the feature
   serves (cart, items, settings, …) and names nothing else,
   the same way `ui/cards/index.ts` maps part types to cards. A
   procedure, its input schema and its composition live in the
   resource's file. An input schema that a client form also
   validates with lives in `<resource>.schema.ts` beside it, which
   imports only zod: the router and the form both import it, and
   the form never imports the router, whose imports reach the
   server code. Merge with `t.mergeRouters` so the client's
   procedure paths do not change. A feature with one resource has
   one resource router; the map file still exists.
10. **Check before you finish.** Walk every file you created or
   moved against the tree. Fix a misplaced file now — do not
   record it for later.
