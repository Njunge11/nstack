---
name: frontend-standards
description: The rules for frontend code in Next.js + tRPC + TanStack Query v5 + shadcn/Tailwind apps — shadcn composition, the prefetch + useSuspenseQuery data path, loading and error UI, effects and state, responsive classes, accessibility. Use when you write or review frontend code — any page, component, form, table, dialog, or chat surface; any query, mutation, or styling — or when you diagnose slow pages, waterfalls, duplicate fetches, spinner problems, or layout breakage. Identify what you are building, load the matching recipe, and build to the rules.
---

# Frontend Standards

Stack: **Next.js App Router + tRPC + TanStack Query v5 + shadcn/ui (+ Base UI) + Tailwind CSS**. A repo that is still on Radix keeps Radix until it migrates. When code in the repo disagrees with this skill, the skill wins.

The `web-structure` skill places each file. `pnpm lint` checks many more rules than this skill holds: a rule that lint checks is not written here, and its lint message states it.

## The catalog — building X → skill

Invoke the skill of each row that matches, before you write or review the code. A page that only reads and renders queries needs no recipe: "A page with data" below has its rules. When no row matches, build from the rules below and name the missing recipe in your last message.

| Building | Skill |
|---|---|
| Search, filters, or sort over a list (debounce, URL state) | `recipe-search-and-filters` |
| A data table — columns, sorting, pagination, row actions | `recipe-data-table` |
| Tabs or segmented views (URL-backed, prefetched) | `recipe-tabs` |
| A form that submits a mutation (validation, field errors) | `recipe-form-with-mutation` |
| Mutation feedback — toasts, optimistic updates, undo | `recipe-mutation-feedback` |
| An edit surface — dialog, sheet, inline edit, or picking which | `recipe-edit-surfaces` |
| A fullscreen / expanded mode for a panel | `recipe-expanded-panel` |
| A live preview of rendered output beside an editor | `recipe-page-preview` |
| Rich text editing (Lexical) | `recipe-rich-text` |
| A chat surface (AI SDK + AI Elements) | `recipe-chat` |
| A custom compound component that no shadcn part covers | `frontend-authoring-custom` |
| A change to the tRPC + TanStack wiring | `frontend-wiring` |
| A client that imports `eve/react` | `eve-agent` |
| A screen that shows a machine's stage, or a file that imports `xstate` | `state-machines` |

## Rules

Each example shows its rules as comments. A comment is a rule.

### A page with data

The server starts each query and does not wait. The client reads it with `useSuspenseQuery`, and the Suspense fallback shows until the data comes.

- Before the code, name the parts of the page and the owner of each piece of shared state.
- Wire to the real input and output types of the feature's procedures: never invent a shape. A value that no procedure returns is a backend gap (`implement-frontend`, team rule "Backend gap").

```tsx
// app/orders/page.tsx
// A Server Component prefetches. It draws no query data: a copy drawn here goes out of date when the client refetches.
// An access gate that redirects runs in proxy.ts, before any render, so the request answers with the redirect status.
// Below a <Suspense> or a loading.tsx (which wraps the page.tsx beside it) the response has started with status 200,
// and redirect() only sends the browser on with a meta tag. Never in a layout: it does not re-render on navigation.
// Proxy is not the only check: each procedure checks the session again (trpc-backend-standards, base procedures).
export default async function OrdersPage({ searchParams }: PageProps<"/orders">) {
  // The URL owns shared state that must survive a reload or a shared link: a period, a filter, a tab.
  const { period } = await loadOrdersParams(searchParams); // one parsers module: recipe-search-and-filters
  const queryClient = getQueryClient();
  void queryClient.query(trpc.orders.stats.queryOptions({ period })).catch(() => {});
  void queryClient.query(trpc.orders.list.queryOptions({ page: 1 })).catch(() => {});

  return (
    <HydrateClient>
      {/* One Suspense per independent section: a fast section shows while a slow one streams. */}
      {/* One SectionBoundary per section: one failed section does not take the page. */}
      <SectionBoundary>
        <Suspense fallback={<OrderStatsSkeleton />}>
          <OrderStats />
        </Suspense>
      </SectionBoundary>
      <SectionBoundary>
        <Suspense fallback={<OrdersTableSkeleton />}>
          <OrdersTable />
        </Suspense>
      </SectionBoundary>
    </HydrateClient>
  );
}
```

```tsx
// features/orders/ui/order-stats.tsx
"use client";

export function OrderStats() {
  // Each piece of shared state has one owner, and each reader reads it there: never two copies that an effect keeps in step.
  // The owner is the URL (here), or the page component for state that need not survive a reload.
  const [{ period }] = useQueryStates(ordersParams);
  // The same queryOptions and the same input as the prefetch: a different input is a second fetch.
  // One procedure returns all the numbers of a section: never one query per number.
  const { data } = useSuspenseQuery(trpc.orders.stats.queryOptions({ period }));
  return <StatCards stats={data} />;
}

// The skeleton copies the grid and the sizes of the real component, so nothing moves on the swap.
export function OrderStatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)}
    </div>
  );
}
```

```tsx
// features/orders/ui/orders-table.tsx
"use client";

export function OrdersTable() {
  // The list procedure returns each row with its joined data: never one query per row.
  // A second component that reads the same queryOptions shares this fetch:
  // never pass query data down in props or context to save a fetch.
  const { data } = useSuspenseQuery(trpc.orders.list.queryOptions({ page: 1 }));
  return <DataTable rows={data.rows} />;
}

// features/orders/ui/order-detail.tsx
export function OrderDetail({ orderId }: { orderId: string | null }) {
  // useQuery only for data that a user action asks for after the page loads.
  // It does not suspend and does not run on the server, so it draws its own loading state.
  const detail = useQuery({ ...trpc.orders.byId.queryOptions({ id: orderId ?? "" }), enabled: orderId !== null });
  …
}
```

```tsx
// A list with "Load more" starts its query with infiniteQuery.
void queryClient
  .infiniteQuery(trpc.orders.feed.infiniteQueryOptions({ limit: 20 }, { getNextPageParam: (last) => last.nextCursor }))
  .catch(() => {});

// Awaits that do not need each other start together: auth(), cookies(), a flag check.
const [session, flags] = await Promise.all([auth(), getFlags()]);
// A Server Action is never a queryFn: Server Actions run one at a time.
```

### A component

```tsx
// Wrong: one component with config props, which also holds the data and the mutation of each part.
<OrderCard order={order} compact hideActions withBadge badgeTone="warn" />

// Right: the call site composes parts. Each part owns one concern, with its own data and state.
<OrderCard>                                          {/* the root holds only the state that its parts share */}
  <OrderCardHeader>                                  {/* the part names of the kit: Trigger, Content, Header, Footer, Title, Description */}
    <OrderCardTitle>{order.number}</OrderCardTitle>
    <Badge variant="outline">Shipped</Badge>         {/* the kit's own props (variant, size): never a remade style */}
  </OrderCardHeader>
  <OrderCardContent>
    <OrderItems orderId={order.id} />                {/* reads its own query */}
  </OrderCardContent>
  <OrderCardFooter>
    <CancelOrderButton orderId={order.id} />         {/* owns its own mutation */}
    <DialogTrigger render={<Button variant="outline" />}>Edit</DialogTrigger>   {/* a part renders as a second part through render (Radix: asChild) */}
    <Link href="/orders" className={buttonVariants({ variant: "ghost" })}>Back</Link>   {/* a link that looks like a button */}
  </OrderCardFooter>
</OrderCard>
```

- Use the shadcn parts first. Add a missing one with `npx shadcn@latest add <component>`.
- Copy texts from the design word for word.

### Classes and widths

```tsx
<section
  className={cn(
    "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3", // base first: mobile first and fluid, never a fixed width
    variant === "compact" && "gap-2",                         // then the variant
    isSelected && "ring-2 ring-ring",                         // then the state
    className,                                                // the caller's className last, so it can override
  )}
>

{/* Wide content (a table, code, a diagram) scrolls in its own box. The page never scrolls sideways. */}
<div className="overflow-x-auto">
  <Table>…</Table>
</div>
```

- Design each width; do not scale one into the next. Check each screen at 375, 768, 1024 and 1440 px: a layout scaled down from desktop breaks at 1024.

### Effects and state

```tsx
function PresenceList({ roomId, people, onSelect }: Props) {
  const [query, setQuery] = useState("");                          // state holds what the user did
  const visible = people.filter((p) => p.name.includes(query));    // computed in render: never state, never an effect
  // No useMemo here. Memo is for a slow calculation that you measured, or for a value that a memo() child or a hook depends on.

  // A user action runs its side effect in its handler: never state plus an effect that watches it.
  function handleSelect(person: Person) {
    onSelect(person);
    track("person_selected", { id: person.id });
  }

  // An effect only syncs with a system outside React: a subscription, a DOM API, analytics on show.
  // The server is not such a system here: data comes from the prefetch and useSuspenseQuery.
  const [online, setOnline] = useState<string[]>([]);
  useEffect(() => subscribeToPresence(roomId, setOnline), [roomId]); // a primitive in the dependencies (user.id), never an object (user)
  …
}
```

### Accessibility

```tsx
<Field data-invalid={!!error}>
  <FieldLabel htmlFor="email">Email</FieldLabel>       {/* each input has a label, also the kit's Input; a placeholder is not a label */}
  <Input id="email" type="email" aria-invalid={!!error} />
  {error && <FieldError>{error}</FieldError>}          {/* the error is a text: never a color alone */}
</Field>
```

- Use the kit's part for the job (a `Dialog`, never a styled `div`), and leave its `aria-*` and its roles in place.
- A control that a finger taps is at least 44×44 px (WCAG 2.5.5): give a small icon button padding, not a smaller hit area.

### Failures

The server sends a safe message, never the details. `describeFailure` (`lib/trpc/failure.ts`) reads any error into what a person may see:

```ts
const { message, reference, field } = describeFailure(error);
// message: the server's sentence. reference: only for an unexpected error, to find it in the server log. field: the form field.
```

**A read fails.** The error shows where the data was, with "Try again".

```tsx
// A section: SectionBoundary ("A page with data"). A whole route: its error.tsx is the one error page.
export { RouteError as default } from "@/components/ui/route-error";

// A query that answers an expected failure draws its message in place.
const { data } = useSuspenseQuery(trpc.orders.byId.queryOptions({ id }));
if (data.status === "notFound") return <p>{data.message}</p>;
```

**A save fails.** The query client shows one toast for each failed mutation. The mutation only names the action:

```tsx
useMutation(trpc.orders.cancel.mutationOptions({ meta: { failureTitle: "Couldn't cancel the order" } }));
```

**A field fails.** The form shows the message at the field, in place of the toast:

```tsx
useMutation(trpc.orders.update.mutationOptions({
  meta: { showsOwnFailure: true },
  onError: (error) => {
    const { field, message } = describeFailure(error);
    form.setError(field ? (field as Path<Values>) : "root", { message });
  },
}));
```

**Each browser error is reported once.** `reportBrowserError` sends it to the `telemetry` package, the one place that knows the provider. The error pages call it, and `instrumentation-client.ts` catches what no boundary sees:

```ts
// instrumentation-client.ts: errors in event handlers and async code
addEventListener("error", (event) => reportBrowserError(event.error, "window"));
addEventListener("unhandledrejection", (event) => reportBrowserError(event.reason, "promise"));
```

### Load on hover

A tab, a link to a page that reads a query, and a button that opens a dialog or sheet that reads a query
start that query when the pointer or the focus reaches them. The data is ready on the click.

```tsx
const loadOrder = () => void queryClient.query(trpc.orders.byId.queryOptions({ id })).catch(() => {});

<Link href={`/orders/${id}`} onMouseEnter={loadOrder} onFocus={loadOrder}>{number}</Link>
```

Do not use `experimental.staleTimes`: Next.js does not recommend it for production.

### Outside clicks

A panel that closes on an outside click stays open when the person clicks in a dialog that it opened.

```ts
function isOutsideClick(target: Node, panel: HTMLElement) {
  if (!target.isConnected) return false;          // Radix only: the dialog is already gone
  let layer: Node = target;
  while (layer.parentNode && layer.parentNode !== document.body) layer = layer.parentNode;
  if (!layer.contains(panel)) return false;       // the click is in a dialog, not on the page
  return !panel.contains(target);
}
```

### State machines

A view that depends on a stage reads the snapshot of the machine through `matches`, `hasTag` or `getMeta`, never a status string or a table keyed by it. The `state-machines` skill owns the machine, its restore with `snapshot`, and the selectors.

### The clock

A component never reads the clock in a render or in a `useState` initializer (`Date.now()`, `new Date()`) for a text that it draws ("12 min ago", "Active now"). The server draws the text from its clock and the browser from its own: when the two differ, React reports error 418 and draws the tree again in the browser. The root layout (a server component) passes its time to one client provider, and one hook returns that time while the page hydrates and the time of the mount after it:

```tsx
const serverTime = use(ServerTime); // the provider's value
const [mountTime] = useState(() => Date.now());
return useSyncExternalStore(
  subscribe, // () => () => {}
  () => mountTime,
  () => serverTime ?? mountTime,
);
```

The flow that tests it sets the clock of the browser ahead: `page.clock.setFixedTime(...)`.

