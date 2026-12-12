---
name: recipe-tabs
description: The frontend recipe for tabs or segmented views — URL-backed and prefetched. Gives the build order, the common failures, and the Verify list. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Tabs and segmented views

Use this recipe when one route shows alternate views the user
switches between — tabs over a list, segmented detail sections.
Tabs live inside a page, so the `recipe-page-with-data` skill applies too — this
recipe only changes what tabs change. Libraries: shadcn `Tabs`
and `nuqs` — install either if missing.

## Build order

1. **Contract delta: the counts.** Tab badge counts come from ONE
   aggregating counts procedure, and its definitions must be the
   same predicates the tab contents query — a count computed one
   way and a list filtered another way drift apart. A mismatch is
   a backend gap: apply the `implement-frontend` skill's "Backend gaps" section.

2. **The URL owns the active tab.** Add `tab` to the route's
   shared parsers module, next to its search/filter params:

   ```ts
   export const ordersParams = {
     tab: parseAsStringLiteral(["open", "shipped", "cancelled"])
       .withDefault("open"),
   };
   export const loadOrdersParams = createLoader(ordersParams);
   ```

3. **Prefetch delta: counts + the active tab only.** In the
   server page from `page-with-data`, do not prefetch every
   tab's data — parse the `tab` param and prefetch its list plus
   the counts:

   ```tsx
   export default async function Page({ searchParams }: PageProps<"/orders">) {
     const { tab } = await loadOrdersParams(searchParams);
     const queryClient = getQueryClient();
     void queryClient.query(trpc.orders.counts.queryOptions()).catch(() => {});
     void queryClient.query(trpc.orders.list.queryOptions({ tab })).catch(() => {});
     return (
       <HydrateClient>
         <Suspense fallback={<OrdersTabsSkeleton />}>
           <OrdersTabs />
         </Suspense>
       </HydrateClient>
     );
   }
   ```

   `PageProps<"/orders">` is the route type that `next typegen`
   generates; the `recipe-search-and-filters` skill, step 3, has
   the `typecheck` script that runs it.

4. **Client: controlled Tabs bound to the URL state**; each content
   panel owns its Suspense boundary. Do not pass `startTransition`
   to `useQueryStates`: nuqs sets the new tab at once, outside that
   transition, and a transition never waits for a Suspense
   boundary that mounts with the new panel. A switch to a tab with
   no cached data shows that panel's skeleton; step 5 is what
   makes a switch instant. `onValueChange` hands the tab value; the tab parser's `parse` turns it into the tab
   literal (an unknown value becomes `null`, the default):

   ```tsx
   const [{ tab }, setParams] = useQueryStates(ordersParams);

   <Tabs value={tab}
     onValueChange={(v) => setParams({ tab: ordersParams.tab.parse(v) })}>
     <TabsList>
       <TabsTrigger value="open" onMouseEnter={prefetchOpen}
         onFocus={prefetchOpen}>
         Open <Badge>{counts.open}</Badge>
       </TabsTrigger>
       …
     </TabsList>
     <TabsContent value="open">
       <Suspense fallback={<ListSkeleton />}><OpenList /></Suspense>
     </TabsContent>
     …
   </Tabs>
   ```

5. **Prefetch a tab on its trigger's hover and focus**, so the
   first switch is instant:

   ```tsx
   const queryClient = useQueryClient();
   const trpc = useTRPC();
   const prefetchOpen = () =>
     void queryClient.query(trpc.orders.list.queryOptions({ tab: "open" })).catch(() => {});
   ```

   The cache deduplicates: hovering twice, or returning to a
   visited tab, fetches nothing while the data is younger than the
   query client's `staleTime` (the `frontend-wiring` skill sets a
   non-zero one; at `0`, each hover refetches).

6. **Tabs that carry their own filters:** a tab switch resets
   tab-scoped params (page, tab-local filters) in the same
   `setParams` call, the way a search commit resets `page`.

## Don't — common failures

- Don't keep the active tab in `useState` and leave the URL
  untouched — reload, share, and back-button then lose the tab.
- Don't prefetch or await every tab's data up front — the active
  tab's data plus hover prefetch covers it.
- Don't compute badge counts with separate logic from the tab
  contents — one counts procedure, same predicates.
- Don't put a spinner inside a tab panel that suspends — the
  panel's Suspense boundary owns loading.
- Don't rebuild tab navigation from `Button`s — `Tabs` carries
  the keyboard map (arrows, Home/End) and ARIA for free.

## Verify

- [ ] The active tab is in the URL; a pasted URL opens the right
      tab server-prefetched; back-button walks tab history
      sanely.
- [ ] Only the active tab's data is fetched up front; other tabs
      prefetch on trigger hover/focus.
- [ ] Badge counts and tab contents share one procedure's
      definitions.
- [ ] A switch to a hovered or visited tab shows its content with
      no skeleton (the prefetch filled the cache); a switch to an
      uncached tab shows that panel's skeleton, never the route's
      `loading.tsx`.
- [ ] A tab switch resets tab-scoped params in the same update.
- [ ] Arrow keys move between triggers (the primitive is intact).
