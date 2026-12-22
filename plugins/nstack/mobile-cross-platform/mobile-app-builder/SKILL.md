---
name: mobile-app-builder
description: Builds and changes an Expo app that the mobile-app-scaffold skill made, slice by slice, from its designs. Use for any work on such an app - "start working on the app", "next slice", or a new or changed screen, feature or API route.
---

# Mobile app builder

## Inputs

| Input | Where |
|---|---|
| The screens | `designs/`. Each `notes` title of `canvas.json` heads a row of boards: one slice, with its steps in the board titles. `<Board>.dc.html` is the source of one screen: it has each size, color and text. Its image `/_blob/<id>` is the file `designs/_blob/<id>`. |
| The components | `design-system/components/<Name>/preview.html`, styled by `bundle.css` |
| The tokens | `src/theme.ts` |
| The business rules | Only the rules that the user's message gives, if any: typed, pasted, or in a file that the message names |

No app yet: run the `nstack:mobile-app-scaffold` skill to its last step first. Start no slice before it ends.

## The designs first

The design system and the designs are two claude.ai artifacts. `design-system/` and `designs/` are their copies, and `design-sources.json` at the repo root has their links: `{"designSystem": "<link>", "designs": "<link>"}`. No such file: ask the user for the two links one time, and write it.

Before each slice, and before each change to a screen, prove that each copy is the same as its source:

1. `list_files` of each link.
2. Compare each `sha256` with `shasum -a 256` of its copy:
    - Design system: `project/tokens.json`, `project/design-system.json` and each file under `project/components/`, at the same path under `design-system/`.
    - Designs: `project/canvas.json`, and each `project/<Board>.dc.html` that `boards` of `canvas.json` names, at the same path under `designs/`.
3. All the same, and the copy has no other `.dc.html` or component file: go on.
4. Else, for each copy that differs: delete its folder, and download it again as step 4 of the `nstack:mobile-app-scaffold` skill says. `tokens.json` changed: run step 7 of that skill too. Commit `docs: the designs from their source`, with only these paths.
5. A changed board that a ticked box of a checklist names: correct its screen to the new board before the next slice, in one commit, and start the reviewer on that board.

## One checklist per slice

A slice is one feature, so its checklist is `src/features/<feature>/checklist.md`. A row with no checklist is not started: take the first one, unless the user names a slice. Build slices that do not depend on each other at the same time.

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

- No rules from the user: no Rules section.
- A board with an animation (`@keyframes` or `transition` in its CSS): one more box, `- [ ] <Board> animation`.
- A slice that adds a native package: one more check for each phone platform of the app, `- [ ] bun run build:<platform> passes`. The platforms are in the scaffold's commit `test(app): the app shows the hello row on <platforms>`. Lint and tests do not build native code.
- The slice that changes the first screen of the app deletes `.maestro/hello.yaml`: the hello screen was the scaffold's proof, and no button leads to it. Keep `src/features/hello/`: it is the shape of a feature.
- A Maestro flow reaches a screen through taps, as a user does. Never `openLink`, and never `xcrun simctl openurl`: iOS asks before it opens a link of the app, and Maestro cannot see that dialog.
- A board that shows a state of a screen (loading, empty, error) goes in the checklist of that screen's feature, also when it is on another row.
- A part of a board that opens or needs the screens of another row belongs to that row's slice. Leave it out, with no button that does nothing, and add a line under Screens: `- Later: <part> of <Board> (<row title>)`.
- After that, change a checklist only to mark a box.
- You cannot stop while a box is open: the skill's Stop hook sends you back.

Tick a box only after its proof:

| Box | Proof |
|---|---|
| A screen | The reviewer reported no difference from its board, or you corrected each one |
| A rule | Its route test passes |
| An animation | The reviewer reported no fault on it |
| The checks command, a native build | It exits with 0 |
| The review | You corrected each fault of the reviewer |

Commit each box when you tick it, before you start the next one: its files and the ticked checklist. The pre-commit hook `scripts/check-boxes.sh` refuses a commit that ticks more than one box, or that ticks a screen or a rule without its code or its test. An app with no such file: copy it and the `boxes` command of `lefthook.yml` from the `nstack:mobile-app-scaffold` skill first.

Mark a box `[-]` only when it waits on the user (an account, a key, a decision) or on another slice, and name which. Hard, long or slow is no reason: build it.

A box that waits on the user:
- Write its code in full, as its page says, as if the value is there. No branch on a missing value.
- Never do the user's part yourself: no browser, no computer use, no CLI of their account. Never ask for it during the slice.
- A check that cannot pass without the value is `[-]` too. A fault of the reviewer that only the value corrects goes under that box, not under the review box: the review box is never `[-]`.
- Write its exact steps in the report, with the app's values filled in: from "The user's part" of its page, or from the official docs of the service when no page has them. The user sees only your messages, never your thinking.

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
1. `schema.ts`: the tables. Add them to `src/server/relations.ts`. Then `bun run db:generate --name=<feature>`. Only `drizzle-kit` writes the files in `drizzle/`: never write, edit or delete one. A data change: `bun run db:generate --custom --name=<name>`, then write its `migration.sql` one time. A migration that is on `main` never changes: correct it with a new one. `[rewrite-migrations]` in a commit message is the user's, never yours.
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
- A new `EXPO_PUBLIC_` value goes in four places: `.env.local`, a GitHub variable, the `env` of the update job in `.github/workflows/ci.yml`, and `phone-sync.env`. The phone build has no `.env.local`.

## Review, then push

1. When the checks command passes, start the `nstack:mobile-builder-reviewer` agent one time, with the path of the checklist. An agent that grades its own work grades it too high.
2. Correct each fault. Run the checks command again.
3. When no box is open: push to `main`.
4. From `app/`, with `run_in_background`: `bash scripts/phone-sync.sh`. Wait for it to end. It puts the new build on each phone of the user, and a failed build shows only here. A `FAILED` line: read the log that it names, correct the cause, push, and run it again.
5. Answer with only this table:

```
| Slice | <the row title> |
|---|---|
| Screens | <ticked> of <all> |
| Rules | <ticked> of <all>, or "None given" |
| Commits | <first>..<last> |
| Phone | <the last line of the phone job for each phone> |
| Not done | <each `[-]` line; or "Nothing"> |
```

Under the table, when a box waits on the user: the heading `Your part`, the exact steps of each such box as one numbered list, and the last line `Tell me "done" when you have done these steps.` Then stop: this one message is all the user needs.

When the user says done: do each thing that waited on it, tick each `[-]` box after its proof, push, and answer with the table again.
