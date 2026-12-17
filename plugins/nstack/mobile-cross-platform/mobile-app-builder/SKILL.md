---
name: mobile-app-builder
description: Builds features in an Expo app that the mobile-app-scaffold skill made - screens, forms, lists, writes, navigation, animation, AI chat, and the Hono, Drizzle and Postgres code behind them. Use whenever the user asks to build, add, change or fix a feature, screen, component, form, list, button, sheet, tab, animation, chat, API route, service, query or table in such an app, even when they only name the feature.
---

# Mobile app builder

Each feature is one folder, `src/features/<feature>/`, in the shape of `src/features/hello/`. Copy that shape.

## Read the page of each block you build

| Building | Read |
|---|---|
| A component, its styles, a hook | `references/components.md` |
| A screen with server data, caching, prefetch | `references/data.md` |
| A list that loads more on scroll | `references/lists.md` |
| A form | `references/forms.md` |
| A write: create, update, delete, toggle | `references/mutations.md` |
| A route, tab, sheet, link | `references/navigation.md` |
| An animation, a gesture | `references/animation.md` |
| A route handler, service, repo or table | `references/backend.md` |
| An AI chat | `references/chat.md` |

## A new feature

1. `schema.ts`: the tables. Add them to `src/server/relations.ts`. Then `bun run db:generate --name=<feature>`.
2. `input.ts`: one Zod schema per input, tied to its table with `satisfies`.
3. `repo.ts`, `service.ts`, `routes.ts`, as in `hello`.
4. Chain the routes in `src/server/index.ts`: `.route("/<feature>", <feature>)`. The app's API types come from this chain.
5. `routes.test.ts`: each route, as in `hello`.
6. `data.ts`, then `screens/`, then a file in `src/app/` that re-exports the screen.

- Name a feature for what the user does: `payment-review`, not `payments`.
- A file that two features use moves to `src/components/`, `src/lib/` or `src/server/`.
- A feature reads another feature's data only through that feature's service.

## Done

`bun run lint && bun check && bun fmt --check && bun run test` passes. Never turn a lint rule off: fix the code.
