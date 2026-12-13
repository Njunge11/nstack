---
name: recipe-tabs
description: The rules for tabs or segmented views — URL-backed and prefetched — as annotated examples. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Tabs and segmented views

For one route that shows alternate views the user switches between: tabs over a list, segmented sections of a detail page. Libraries: the kit's `Tabs`, `nuqs`. Each comment in an example is a rule.

## The counts

```ts
// features/orders/db/orders.repo.ts
// The counts use the same predicates that the tab lists filter with: a count computed one way and a list
// filtered another way drift apart.
const TAB_WHERE = {
  open: inArray(orders.status, ["placed", "paid"]),
  shipped: eq(orders.status, "shipped"),
  cancelled: eq(orders.status, "cancelled"),
} satisfies Record<OrdersTab, SQL>;

const list = (tab: OrdersTab) => db.select().from(orders).where(TAB_WHERE[tab]).limit(PAGE_SIZE);
const count = (tab: OrdersTab) => db.$count(orders, TAB_WHERE[tab]);

// features/orders/api/orders.router.ts
// The badge counts come from one counts procedure: { open, shipped, cancelled }.
// A count that does not match its list is a backend gap (implement-frontend, team rule "Backend gap").
counts: protectedProcedure.query(({ ctx }) => makeOrderCountsService(deps(ctx)).counts()),
```

## The server page

```ts
// The tab is a param of the route's parsers module, beside its search and filter params:
// a reload, a shared link and the back button keep it.
export const ordersParams = {
  tab: parseAsStringLiteral(["open", "shipped", "cancelled"]).withDefault("open"),
  page: parseAsInteger.withDefault(1),
};
export const loadOrdersParams = createLoader(ordersParams);
```

```tsx
// app/orders/page.tsx
export default async function Page({ searchParams }: PageProps<"/orders">) {
  const { tab } = await loadOrdersParams(searchParams);
  const queryClient = getQueryClient();
  // The counts and the active tab only: never every tab's data. The other tabs load on hover.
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

## The tabs

```tsx
const [{ tab }, setParams] = useQueryStates(ordersParams);
const loadOpen = () => void queryClient.query(trpc.orders.list.queryOptions({ tab: "open" })).catch(() => {});

// The kit's Tabs carries the keyboard map (arrows, Home, End) and the ARIA: never rebuild tabs from Buttons.
// The parser turns the value into the tab literal; an unknown value becomes null, the default.
// A switch also resets the tab's own params (its page, its filters) in the same setParams call.
<Tabs value={tab} onValueChange={(v) => setParams({ tab: ordersParams.tab.parse(v), page: 1 })}>
  <TabsList>
    <TabsTrigger value="open" onMouseEnter={loadOpen} onFocus={loadOpen}>
      Open <Badge>{counts.open}</Badge>
    </TabsTrigger>
    …
  </TabsList>
  {/* Each panel has its own Suspense boundary. A switch to a tab with no data in the cache shows that panel's
      skeleton, never the route's loading.tsx. A hovered or visited tab shows at once.
      Never pass startTransition to useQueryStates to hold the old panel: nuqs sets the tab outside that
      transition, and a transition never waits for a boundary that mounts with the new panel. */}
  <TabsContent value="open">
    <Suspense fallback={<OrdersListSkeleton />}><OpenOrders /></Suspense>
  </TabsContent>
  …
</Tabs>
```
