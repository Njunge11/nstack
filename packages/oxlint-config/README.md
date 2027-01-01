# @njungching/oxlint-config

The nstack oxlint rules: one source for every project.

```bash
bun add -d --exact oxlint@1.98.0 oxlint-tsgolint@7.0.2009 @njungching/oxlint-config
```

```ts
// oxlint.config.ts
import { defineConfig } from "oxlint"
import mobile from "@njungching/oxlint-config/mobile"

// typeAware runs the rules that need types; oxlint reads it from the root config only.
export default defineConfig({ extends: [mobile], options: { typeAware: true } })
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
| `typescript/no-floating-promises`, `no-misused-promises` | A promise that no one awaits, or an `async` function passed where nothing awaits it (type-aware: `options.typeAware` in the root config, and `oxlint-tsgolint`) |
| `typescript/no-deprecated` | A call that its package marks `@deprecated`, such as `prefetchQuery`, `ensureQueryData`, `toUIMessageStreamResponse` (type-aware) |
| `typescript/switch-exhaustiveness-check` | A `switch` on a union with no branch for one of its members, such as a tool part state (type-aware) |
| `react/set-state-in-effect`, `no-deriving-state-in-effects`, `set-state-in-render` | An Effect that derives state, or a state set during render: compute the value in render |
| `react/refs`, `purity`, `immutability`, `static-components`, `use-memo`, `preserve-manual-memoization`, `react-hooks/exhaustive-deps` | Code that the React Compiler cannot memoize: a ref read in render, an impure call, a changed prop, a component made in render, a wrong `useMemo`, missing dependencies |
| `no-await-in-loop` (oxlint) | An `await` in a loop in `src/features/*/routes.ts`, `service.ts` or `repo.ts`: one query for many rows |
| `unicorn/prefer-string-starts-ends-with`, `prefer-includes`, `prefer-string-replace-all`, `prefer-regexp-test` | A regex or `indexOf` where a string method does the test |
| `no-restricted-imports` (oxlint) | `Animated`, `LayoutAnimation`, `KeyboardAvoidingView` from `react-native`; `useMemo`, `useCallback`, `memo` from `react`; `expo-router/js-stack`; `useGlobalSearchParams`; `Gesture`, `BaseButton`, `RectButton`, `BorderlessButton` from `react-native-gesture-handler`; `agents/ai-react`, `agents/ai-chat-agent`. In every file, next to the import rules of each layer |
| `@tanstack/query/exhaustive-deps`, `stable-query-client`, `no-rest-destructuring`, `no-unstable-deps`, `infinite-query-property-order`, `mutation-property-order`, `prefer-query-options` | A query key without each variable of its `queryFn`, a `QueryClient` made in render, `...rest` of a query, a query result as a hook dependency, options out of order, query options not from `queryOptions`; from `@tanstack/eslint-plugin-query` |
| `react-native/no-inline-styles`, `no-color-literals`, `no-unused-styles` | An inline style of fixed values, a color literal in a style, a style that nothing uses; from `eslint-plugin-react-native` |
| `drizzle/enforce-update-with-where`, `enforce-delete-with-where` | A `db.update` or `db.delete` (or `tx.`) with no `.where` in `repo.ts`; from `eslint-plugin-drizzle` |
| `regexp/no-super-linear-backtracking` | A regex that can take exponential time on some input; from `eslint-plugin-regexp` |
| `nstack/transaction-writes` | A service function with 2 or more awaited writes of its repo (a repo function that inserts, updates or deletes) outside `db.transaction` |
| `nstack/no-db-in-transaction` | `db` used inside the `db.transaction(async (tx) => ...)` callback, in `service.ts` or `repo.ts` |
| `nstack/no-query-per-row` | A `db.`/`tx.` query or a repo call inside a `.map`, `.flatMap` or `.forEach` callback, in `service.ts` or `repo.ts` |
| `nstack/no-offset` | `.offset(` in `repo.ts`: pages go by cursor |
| `nstack/no-format-regex` | `z.string().regex(...)` for a format that Zod has: email, URL, UUID, E.164 phone, ISO date or date-time |
| `nstack/no-raw-sql-input` | `sql.raw(...)` of anything but a fixed string |
| `nstack/theme-values` | A size or color literal in `StyleSheet.create` in the app code (not 0, `flex`, `opacity`, `zIndex` and other unitless keys): it comes from `src/theme.ts`. A space or a radius that is a sum of steps, or a step of the other scale, and not more than the largest step: it is one step of its own scale, and `oxlint --fix` writes the nearest |
| `nstack/returned-invalidation` | `invalidateQueries` as a statement in `onSuccess` or `onSettled`, not returned |
| `nstack/cancel-before-optimistic` | `setQueryData` in `onMutate` with no `cancelQueries` before it |
| `nstack/guarded-load-more` | `onEndReached` that calls `fetchNextPage` without checking `hasNextPage` and `isFetching` |
| `nstack/flashlist-props` | A `FlashList` without `keyExtractor`, or with `estimatedItemSize` |
| `nstack/no-double-submit` | An `onPress` that calls `.mutate` or `.mutateAsync`, on a control whose `disabled` does not read `isPending` |
| `nstack/pressable-role` | A `Pressable` with `onPress` and no `role` |
| `nstack/animate-transforms` | `width`, `height`, `top`, `left`, `margin*` or `padding*` returned by `useAnimatedStyle` or named in `transitionProperty` |
| `nstack/no-shared-value-in-render` | `.value` of a `useSharedValue` read in the body of the component, not in a worklet or a handler |
| `nstack/static-animation-builder` | A Reanimated builder called inside `entering`, `exiting` or `layout`, such as `entering={FadeIn.duration(150)}` |
| `nstack/sheet-options` | A header option on a `presentation: "formSheet"` route (but `headerShown: false`), or `sheetAllowedDetents` not ascending or longer than 3 |
| `nstack/checked-agent` | `agentsMiddleware` options without both `onBeforeConnect` and `onBeforeRequest` |
| `nstack/stop-when` | `streamText` with `tools` and no `stopWhen` |
| `nstack/pruned-history` | `streamText` `messages` that are not from `pruneMessages`, or `.slice(-n)` on messages |
| `nstack/agent-host` | `useAgent` without `host` |

The icon files that `bun run icons` generates (`src/components/icons/**`) are exempt from `no-restricted-imports` and `typescript/no-deprecated`.

The `nstack/` rules are a JS plugin (`plugin.js`), an alpha feature of oxlint, so `peerDependencies` pins one oxlint version and `bun run test` proves the rule on it. `mobile.test.js` runs the real oxlint on the real `mobile` config: for each rule, one sample it must flag and one it must let pass.

A rule changes here first. Each project then runs `bun add -d --exact @njungching/oxlint-config@latest oxlint@<the version in its peerDependencies>`.
