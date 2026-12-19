# CLAUDE.md

An Expo app in `app/`, with its API (Hono, Cloudflare Worker, Drizzle, Postgres).

Before code that touches an Expo or React Native API, read https://docs.expo.dev/llms.txt. Never answer from memory.

## Commands (from `app/`)

- `bun run dev`: the API and Metro.
- `bun run ios` / `bun run android`: the debug build. Build again after a native package, `app.json` or a font changes.
- Done when this passes: `bun run lint && bun check && bun fmt --check && bun run test`.
- `bun run db:generate --name=<name>`, then `bun run db:migrate`. Only `drizzle-kit` writes the files in `drizzle/`: never write, edit or delete one. `bun run db:check` proves it.

## Rules

- `bunx expo install`, never `bun add`, for an Expo package.
- Never `expo lint`. The lint is oxlint.
- Never edit `ios/` or `android/`.
- Never read `.env.local`.
- A new feature copies `src/features/hello/`.
- Colors and sizes come from `src/theme.ts`.
