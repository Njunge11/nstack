# @njungching/oxlint-config

The nstack oxlint rules: one source for every project.

```bash
bun add -d oxlint @njungching/oxlint-config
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

A rule changes here first. Each project then runs `bun add -d @njungching/oxlint-config@latest`.
