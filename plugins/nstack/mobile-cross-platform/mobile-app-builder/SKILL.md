---
name: mobile-app-builder
description: Builds an Expo app that the mobile-app-scaffold skill made, slice by slice, from its designs and business rules - screens, components, forms, lists, writes, navigation, animation, AI chat, and the Hono, Drizzle and Postgres code behind them. Use whenever the user asks to start or continue the work on such an app ("start working on the app", "next slice"), or to build, add, change or fix a feature, screen, component, form, list, button, sheet, tab, animation, chat, API route, service, query or table in it.
hooks:
  Stop:
    - hooks:
        - type: prompt
          prompt: 'Read the conversation. If the assistant is building a slice through a checklist, and its last message does not show that every box of that checklist is ticked or marked "[-]" with a reason, answer {"ok": false, "reason": "The checklist has open boxes. Do each one and tick it, or mark it [-] with its reason. Then answer with the report table."}. In every other case answer {"ok": true}.'
---

# Mobile app builder

## Inputs

| Input | Where |
|---|---|
| The screens | `designs/`. Each `notes` title of `canvas.json` heads a row of boards: one slice, with its steps in the board titles. `<Board>.dc.html` is the source of one screen: it has each size, color and text. |
| The components | `design-system/components/<Name>/preview.html`, styled by `bundle.css` |
| The tokens | `src/theme.ts` |
| The business rules | The rules file that the user gives, if any |

## One checklist per slice

`checklists/<slice>.md`, at the repo root. A row with no checklist is not started: take the first one, unless the user names a slice. Build slices that do not depend on each other at the same time.

Write the checklist before any code:

```markdown
# <the row title>

## Screens
- [ ] <Board>: <the board title>

## Rules
- [ ] <one business rule of the slice>

## Checks
- [ ] `bun run lint && bun check && bun fmt --check && bun run test` passes
- [ ] The review has no fault left
```

- A board that shows a state of a screen (loading, empty, error) goes in the checklist of that screen's slice, also when it is on another row.
- After that, change a checklist only to mark a box.
- You cannot stop while a box is open: the skill's Stop hook sends you back.

Tick a box only after its proof:

| Box | Proof |
|---|---|
| A screen | The reviewer reported no difference from its board, or you corrected each one |
| A rule | Its route test passes |
| The checks command | It exits with 0 |
| The review | You corrected each fault of the reviewer |

A box that you cannot tick: mark it `[-]`, with the reason after it.

## Build

Each feature is one folder, `src/features/<feature>/`, in the shape of `src/features/hello/`. Read the page of each block you build:

| Building | Read |
|---|---|
| A component, its styles, a hook | `references/components.md` |
| A screen with server data, caching, prefetch | `references/data.md` |
| A list that loads more on scroll, a search | `references/lists.md` |
| A form | `references/forms.md` |
| A write: create, update, delete, toggle | `references/mutations.md` |
| A route, tab, sheet, link | `references/navigation.md` |
| An animation, a gesture | `references/animation.md` |
| A route handler, service, repo or table | `references/backend.md` |
| An AI chat | `references/chat.md` |
| Sign-in, sign out, delete the account, a signed-in route | `references/auth.md` |
| A push notification, a scheduled job | `references/notifications.md` |

A new feature:
1. `schema.ts`: the tables. Add them to `src/server/relations.ts`. Then `bun run db:generate --name=<feature>`.
2. `input.ts`: one Zod schema per input, tied to its table with `satisfies`.
3. `repo.ts`, `service.ts`, `routes.ts`, as in `hello`.
4. Chain the routes in `src/server/index.ts`: `.route("/<feature>", <feature>)`. The app's API types come from this chain.
5. `routes.test.ts`: each route, as in `hello`, and one test for each rule of the checklist.
6. `data.ts`, then `screens/`, then a file in `src/app/` that re-exports the screen.

- Each design system component that a board uses is in `src/components/ui/` before its screen (`references/components.md`).
- Name a feature for what the user does: `payment-review`, not `payments`.
- A file that two features use moves to `src/components/`, `src/lib/` or `src/server/`.
- A feature reads another feature's data only through that feature's service.
- Never turn a lint rule off: fix the code.

## Review, then push

1. When the checks command passes, start the `nstack:mobile-builder-reviewer` agent one time, with the path of the checklist. An agent that grades its own work grades it too high.
2. Correct each fault. Run the checks command again.
3. When no box is open: commit, push to `main`, and answer with only this table:

```
| Slice | <the row title> |
|---|---|
| Screens | <ticked> of <all> |
| Rules | <ticked> of <all> |
| Commit | <short hash> |
| Not done | <each `[-]` line; or "Nothing"> |
```
