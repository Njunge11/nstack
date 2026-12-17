# Screens with server data

`data.ts` holds the query options and the hooks. Each answer goes through `call(...)`.

```ts
// src/features/payment-review/data.ts
import { queryOptions, useQuery } from "@tanstack/react-query"

import { api, call } from "@/lib/api"

export function paymentQuery(id: string) {
  return queryOptions({
    queryKey: ["payment-review", id],
    queryFn: () => call(api["payment-review"][":id"].$get({ param: { id } })),
    staleTime: 30_000,
  })
}

export function usePayment(id: string) {
  return useQuery(paymentQuery(id))
}
```

- The key starts with the feature, then holds every variable that `queryFn` uses.
- Set `staleTime` to how long the data stays true. The default, 0, refetches on each mount.

## The four states

Render them in this order:
1. `isPending`: the loading state.
2. `isError`: `error.message`, which is written for the user, and a retry that calls `refetch()`.
3. No data: an empty state that says what to do next.
4. The data.

## Prefetch

- A screen that the user opens next with a `Link`: `<Link href={...} prefetch>`. Expo Router renders it off screen, so its queries start.
- A screen that a press opens: `void queryClient.query(paymentQuery(id)).catch(() => {})` in `onPressIn`. `prefetchQuery` and `ensureQueryData` are deprecated.

## Focus and network, once per app

React Native has no browser focus or online events. If `src/app/_layout.tsx` does not set these, add them (TanStack Query, "React Native"), after `bunx expo install expo-network`:

```ts
import { focusManager, onlineManager } from "@tanstack/react-query"
import * as Network from "expo-network"
import { AppState } from "react-native"

onlineManager.setEventListener((setOnline) => {
  const subscription = Network.addNetworkStateListener((state) => setOnline(!!state.isConnected))
  return subscription.remove
})

AppState.addEventListener("change", (status) => focusManager.setFocused(status === "active"))
```
