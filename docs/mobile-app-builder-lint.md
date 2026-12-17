# mobile-app-builder: lint candidates

Rules that can enforce the skill. None is in `@njungching/oxlint-config/mobile` yet.

## Built into oxlint 1.98: turn on

| Rule | Enforces |
|---|---|
| `react/set-state-in-effect`, `react/no-deriving-state-in-effects`, `react/set-state-in-render` | No Effect for derived state (`components.md`) |
| `react/refs`, `react/purity`, `react/immutability`, `react/static-components`, `react/exhaustive-deps` | React Compiler rules |
| `react/use-memo`, `react/preserve-manual-memoization` | Memo use |
| `no-await-in-loop` | No query per row in a loop |
| `unicorn/prefer-string-starts-ends-with`, `unicorn/prefer-includes`, `unicorn/prefer-string-replace-all`, `unicorn/prefer-regexp-test` | No regex for a string method |
| `typescript/no-deprecated` (type-aware) | `prefetchQuery`, `ensureQueryData`, `toUIMessageStreamResponse`, `stepCountIs` |
| `typescript/switch-exhaustiveness-check` (type-aware) | A branch for each tool part state |
| `no-restricted-imports` | Bans: `Animated`, `LayoutAnimation`, `KeyboardAvoidingView` from `react-native`; `useMemo`, `useCallback`, `memo` from `react`; `expo-router/js-stack`; `useGlobalSearchParams`; `Gesture` and the deprecated buttons from `react-native-gesture-handler`; `agents/ai-react`, `agents/ai-chat-agent` |

## ESLint plugins, through oxlint `jsPlugins` (alpha)

| Plugin: rules | Enforces |
|---|---|
| `@tanstack/eslint-plugin-query`: `exhaustive-deps`, `stable-query-client`, `no-rest-destructuring`, `no-unstable-deps`, `infinite-query-property-order`, `mutation-property-order`, `prefer-query-options` | Query keys, one client, `queryOptions` |
| `eslint-plugin-react-native`: `no-inline-styles`, `no-color-literals`, `no-unused-styles` | Styles (tested under oxlint 1.98) |
| `eslint-plugin-drizzle`: `enforce-update-with-where`, `enforce-delete-with-where` | `.where` on each write |
| `eslint-plugin-regexp`: `no-super-linear-backtracking` | No regex that can hang |

## Custom rules for `plugin.js`

| Fault | Detect |
|---|---|
| Writes without a transaction | A service function with 2 or more awaited repo writes, none inside `db.transaction` |
| `db` inside a transaction | A `db.` call inside the `db.transaction(async (tx) => ...)` callback |
| Query per row | An awaited `db.`/repo call inside `.map` or `Promise.all(...map)` |
| Offset pages | `.offset(` in `repo.ts` |
| Regex for a known format | `z.string().regex(` |
| Raw SQL with input | `sql.raw(` with an interpolated template |
| Raw values in styles | A number or color literal in `StyleSheet.create`, not from `src/theme.ts` |
| Invalidation not returned | `invalidateQueries` as a bare statement in `onSuccess` or `onSettled` |
| Optimistic update races a refetch | `setQueryData` in `onMutate` with no `cancelQueries` before it |
| Load-more without a guard | `onEndReached` that calls `fetchNextPage` without `hasNextPage` and `isFetching` |
| FlashList props | `FlashList` without `keyExtractor`, or with `estimatedItemSize` |
| Double submit | `onPress` that calls `.mutate` with no `disabled` that reads `isPending` |
| Button with no role | `Pressable` with `onPress` and no `role` |
| Layout animated | `width`, `height`, `top`, `left`, `margin*`, `padding*` returned by `useAnimatedStyle` or in `transitionProperty` |
| Shared value read in render | `.value` of a `useSharedValue` outside a worklet |
| Builder made in render | A layout animation builder written inline in `entering`, `exiting` or `layout` |
| Bad sheet | `presentation: "formSheet"` with header options, or `sheetAllowedDetents` unsorted or longer than 3 |
| Unchecked agent | `agentsMiddleware` options without both `onBeforeConnect` and `onBeforeRequest` |
| Endless tool loop | `streamText` with `tools` and no `stopWhen` |
| Unpruned history | `streamText` `messages` not from `pruneMessages`, or `.slice(-n)` on messages |
| Agent with no host | `useAgent` without `host` |
