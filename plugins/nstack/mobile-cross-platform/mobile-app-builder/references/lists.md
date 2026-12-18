# Lists

A list of server data is a `FlashList` (`bunx expo install @shopify/flash-list`) that loads pages by cursor. `.map` inside a `ScrollView` only for a short list with a fixed length.

## Repo: one page

Order by a unique, sequential column, and fetch one row more than the page to know if another page exists (Drizzle, "Cursor-based pagination"). Never `.offset`: it skips or repeats rows when rows change.

```ts
export async function paymentsPage(db: Db, userId: string, cursor: number | undefined, size: number) {
  return span("payment-review.repo.paymentsPage", { db, userId, cursor, size }, async () =>
    db
      .select()
      .from(payments)
      .where(and(eq(payments.userId, userId), cursor === undefined ? undefined : lt(payments.id, cursor)))
      .orderBy(desc(payments.id))
      .limit(size + 1),
  )
}
```

- Ordered by a column that is not unique, such as a date: order by it and then by `id`, compare both in `where`, and add an index on both.
- The service returns `{ items: rows.slice(0, size), nextCursor }`. `nextCursor` is the last item's `id` as a string, or `null` when `rows.length <= size`.
- `input.ts`: `cursor: z.coerce.number().int().optional()`, read with `zValidator("query", ...)`.

## Client

```ts
// data.ts
export function paymentsQuery() {
  return infiniteQueryOptions({
    queryKey: ["payment-review", "list"],
    queryFn: ({ pageParam }) => call(api["payment-review"].$get({ query: { cursor: pageParam } })),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
}
```

```tsx
// screens/PaymentsScreen.tsx
const list = useInfiniteQuery(paymentsQuery())
const items = list.data?.pages.flatMap((page) => page.items) ?? []

<FlashList
  data={items}
  keyExtractor={(payment) => String(payment.id)}
  renderItem={({ item }) => <PaymentRow payment={item} />}
  onEndReached={() => {
    if (list.hasNextPage && !list.isFetching) void list.fetchNextPage()
  }}
  ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator /> : null}
  refreshing={list.isRefetching && !list.isFetchingNextPage}
  onRefresh={() => void list.refetch()}
/>
```

- `onEndReached` checks `hasNextPage` and `isFetching`: an infinite query runs one fetch at a time.
- Always `keyExtractor`. No `estimatedItemSize`: FlashList v2 does not use it. No `key` prop inside an item.
- The row is its own component in `components/`.
- The four states of `data.md` apply.

## Search

- A short list that the API returns whole: filter it on the phone, as the user types. No request per letter.
- A long list in pages: the server searches. The query key holds the search text, debounced so that a query starts only when the user stops typing, and `placeholderData: keepPreviousData` keeps the last rows on the screen until the new ones come.
