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
| `nstack/traced-exports` | An exported function of `src/features/*/service.ts` or `repo.ts` whose body is not one `return span("<feature>.<layer>.<function>", { ...each parameter }, async () => { ... })` |
| `nstack/derived-types` | An `interface` or a `{ … }` type in `src/features/*/routes.ts`, `service.ts`, `repo.ts` or `data.ts`: data types derive from `schema.ts` and `input.ts` |
| `nstack/validated-input` | In `routes.ts`, reading the request directly (`c.req.json()`, `query`, `param`, …), a `zValidator` without `rejectInvalid`, or another validator |
| `nstack/no-catch` | A `try`/`catch` or `.catch(...)` in `routes.ts`: `onError` answers every error |
| `nstack/checked-response` | A `.json()` in `data.ts`: each answer is read through `call(...)` |
| `nstack/no-function-factories` | In the feature files, a function that returns a function or an object of functions |
| `complexity` (oxlint) | A function with a cyclomatic complexity over 10 (McCabe, NIST SP 500-235) |
| `sonarjs/cognitive-complexity` | A function with a cognitive complexity over 15 (SonarSource's default), from `eslint-plugin-sonarjs` |

The `nstack/` rules are a JS plugin (`plugin.js`), an alpha feature of oxlint, so `peerDependencies` pins one oxlint version and `bun run test` proves the rule on it.

A rule changes here first. Each project then runs `bun add -d --exact @njungching/oxlint-config@latest oxlint@<the version in its peerDependencies>`.
