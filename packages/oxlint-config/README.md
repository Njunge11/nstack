# @njungching/oxlint-config

The nstack oxlint rules: one source for every project.

```bash
bun add -d --exact oxlint@1.98.0 @njungching/oxlint-config
```

```ts
// oxlint.config.ts
import { defineConfig } from "oxlint"
import mobile from "@njungching/oxlint-config/mobile"

export default defineConfig({ extends: [mobile] })
```

| Config | For |
|---|---|
| `mobile` | An Expo app with a Hono backend on Cloudflare Workers, one folder for each feature in `src/features/` |

| Rule | What it refuses |
|---|---|
| `nstack/traced-exports` | A function of `src/features/*/service.ts` or `repo.ts` exported other than from `traced(...)` |
| `nstack/derived-types` | An `interface` or a `{ … }` type in `src/features/*/routes.ts`, `service.ts`, `repo.ts` or `data.ts`: data types derive from `schema.ts` and `input.ts` |

The `nstack/` rules are a JS plugin (`plugin.js`), an alpha feature of oxlint, so `peerDependencies` pins one oxlint version and `bun run test` proves the rule on it.

A rule changes here first. Each project then runs `bun add -d --exact @njungching/oxlint-config@latest oxlint@<the version in its peerDependencies>`.
