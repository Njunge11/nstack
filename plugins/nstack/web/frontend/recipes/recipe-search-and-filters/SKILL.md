---
name: recipe-search-and-filters
description: The rules for search, filters, sort or pagination over a list, as annotated examples — the server narrows the rows, the URL owns the state, the search input debounces. Use when you build, review or fix that surface, including a list that falls back to its skeleton or spinner on each search, filter or page change. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Search, filters, and sort over a list

For a list that the user narrows: a search box, filter selects, a sort control, pages. Libraries: `nuqs` for the URL state, `use-debounce`. Each comment in an example is a rule.

## The server narrows the rows

```ts
// features/products/api/products.schema.ts
// The list procedure takes each narrowing in its input: q, the filters, sort, page.
export const listProductsInput = z.object({
  q: z.string(),
  status: z.enum(["all", "open", "closed"]),
  sort: z.enum(["newest", "title"]),
  page: z.int().min(1),
});

// features/products/api/products.router.ts
// The repo narrows in SQL (WHERE, ORDER BY, LIMIT), and the procedure returns { rows, total }.
// A procedure that returns the whole list for the client to narrow is a backend gap (implement-frontend, team rule "Backend gap").
list: protectedProcedure.input(listProductsInput).query(({ ctx, input }) => makeListProductsService(deps(ctx)).list(input)),
```

## The URL owns the state

```ts
// features/products/ui/search-params.ts: the one definition of the params. The server page and the client import it.
import { createLoader, parseAsInteger, parseAsString, parseAsStringLiteral } from "nuqs/server";

// Every committed narrowing lives in the URL, also in a dashboard card or a small widget.
// A missing or invalid param falls back to its default, so a mangled URL still renders.
export const productsListParams = {
  q: parseAsString.withDefault(""),
  status: parseAsStringLiteral(["all", "open", "closed"]).withDefault("all"),
  sort: parseAsStringLiteral(["newest", "title"]).withDefault("newest"),
  page: parseAsInteger.withDefault(1),
};
export const loadProductsListParams = createLoader(productsListParams);
```

```tsx
// app/products/page.tsx
// The page parses the URL with the loader, so a pasted link lands on the narrowed list, prefetched.
// PageProps is the route type that `next typegen` writes; the app's typecheck script runs it first.
export default async function Page({ searchParams }: PageProps<"/products">) {
  const filters = await loadProductsListParams(searchParams);
  const queryClient = getQueryClient();
  void queryClient.query(trpc.products.list.queryOptions(filters)).catch(() => {});
  return (
    <HydrateClient>
      <Suspense fallback={<ProductsListSkeleton />}>
        <ProductsList />
      </Suspense>
    </HydrateClient>
  );
}
```

## The old list stays while the new one loads

```tsx
// features/products/ui/products-list.tsx
"use client";

export function ProductsList() {
  const [filters, setFilters] = useQueryStates(productsListParams);
  // The query reads the deferred filters: React keeps the shown list on screen until the narrowed one comes,
  // whatever changed the URL (a filter, the back button, another component).
  // Never pass startTransition to useQueryStates for this: nuqs sets its state outside that transition,
  // so the query suspends to the fallback. That option is for shallow: false server updates.
  const shown = useDeferredValue(filters);
  const isStale = shown !== filters; // useQueryStates returns the same object until a value changes
  // The client never searches, filters or sorts the fetched rows, even a short list: a list that shows a cap
  // (the newest 5, one page) holds only part of the rows, and a search must reach every row.
  const { data } = useSuspenseQuery(trpc.products.list.queryOptions(shown));

  // Two empty states. Filters that match nothing: say so, with "Clear filters" (setFilters(null) restores each default).
  // Nothing exists yet: the feature's own empty state with its create action.
  // The branch: does any narrowing param differ from its default?
  const isNarrowed = filters.q !== "" || filters.status !== "all";
  if (data.rows.length === 0) {
    return isNarrowed ? <NoMatches onClear={() => setFilters(null)} /> : <ProductsEmpty />;
  }

  // The list stays under the Suspense boundary that first showed it: a boundary that mounts with the new input shows its fallback.
  // While isStale, the old list is dimmed.
  // An end-to-end test proves it: it holds the list request back, and the old rows stay with no skeleton.
  return <ProductRows rows={data.rows} className={cn(isStale && "opacity-60")} />;
}
```

## The search box debounces

```tsx
function ProductsSearch() {
  const [filters, setFilters] = useQueryStates(productsListParams);
  // The box holds a draft, and the URL gets the commit, debounced. A keystroke never reaches setFilters:
  // the query runs on each change of the URL state. nuqs's limitUrlUpdates: debounce() delays only the URL write, not the state.
  const [draft, setDraft] = useState(filters.q);
  // When q changes outside the box (clear filters, the back button), the draft follows it during render, not in an effect.
  const [seenQ, setSeenQ] = useState(filters.q);
  if (filters.q !== seenQ) {
    setSeenQ(filters.q);
    setDraft(filters.q);
  }
  // Each narrowing change (q, a filter, the sort) sets page: 1 in the same setFilters call: page 7 of a new search is empty.
  // A filter select and the sort commit at once, with no debounce.
  const commit = useDebouncedCallback((q: string) => setFilters({ q, page: 1 }), 400);

  return <Input aria-label="Search products" value={draft} onChange={(e) => { setDraft(e.target.value); commit(e.target.value); }} />;
}
```

The page links are the kit's one `Pagination`, as `recipe-data-table` shows.
