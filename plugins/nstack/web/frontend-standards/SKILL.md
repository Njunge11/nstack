---
name: frontend-standards
description: The rules for frontend code in Next.js + tRPC + TanStack Query v5 + shadcn/Tailwind apps — shadcn composition, the prefetch + useSuspenseQuery data path, loading and error UI, effects and state, responsive classes, accessibility. Use when you write or review frontend code — any page, component, form, table, dialog, or chat surface; any query, mutation, or styling — or when you diagnose slow pages, waterfalls, duplicate fetches, spinner problems, or layout breakage. Identify what you are building, load the matching recipe, and build to the rules.
---

# Frontend Standards

Stack: **Next.js App Router + tRPC + TanStack Query v5 + shadcn/ui (+ Base UI) + Tailwind CSS**. A repo that is still on Radix keeps Radix until it migrates. When code in the repo disagrees with this skill, the skill wins.

The `web-structure` skill places each file. `pnpm lint` checks many more rules than this skill holds: a rule that lint checks is not written here, and its lint message states it.

## The catalog — building X → recipe

Invoke the recipe skill of each row that matches, before you write or review the code. When no row matches, build from the rules below and name the missing recipe in your last message.

| Building | Recipe skill |
|---|---|
| A page that reads and renders queries — dashboard, details, list | `recipe-page-with-data` |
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

Also: `frontend-authoring-custom` for a new compound component that no shadcn part covers, and `frontend-wiring` for the tRPC + TanStack wiring.

## Rules

Each example shows its rules as comments. A comment is a rule.

### A page with data

The server starts each query and does not wait. The client reads it with `useSuspenseQuery`, and the Suspense fallback shows until the data comes.

```tsx
// app/orders/page.tsx
// A Server Component prefetches. It draws no query data: a copy drawn here goes out of date when the client refetches.
export default function OrdersPage() {
  prefetch(trpc.orders.stats.queryOptions({ period: "30d" })); // each query that the tree renders
  prefetch(trpc.orders.list.queryOptions({ page: 1 }));        // not awaited, so both start together

  return (
    <HydrateClient>
      {/* One Suspense per independent section: a fast section shows while a slow one streams. */}
      {/* react-error-boundary around a section: one broken section does not take the page. */}
      <ErrorBoundary fallback={<SectionError />}>
        <Suspense fallback={<OrderStatsSkeleton />}>
          <OrderStats />
        </Suspense>
      </ErrorBoundary>
      <Suspense fallback={<OrdersTableSkeleton />}>
        <OrdersTable />
      </Suspense>
    </HydrateClient>
  );
}
```

```tsx
// features/orders/ui/order-stats.tsx
"use client";

export function OrderStats() {
  // The same queryOptions and the same input as the prefetch: a different input is a second fetch.
  // One procedure returns all the numbers of a section: never one query per number.
  const { data } = useSuspenseQuery(trpc.orders.stats.queryOptions({ period: "30d" }));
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

- The test for each component: list the concerns it owns (each data source, each mutation, each interaction). It keeps the one that its name says. Concerns in hooks and handlers count the same as concerns in props.
- State lives in the closest common parent of the components that render it. State that one child renders stays in that child.
- Use the installed shadcn parts (`Button`, `Card`, `Dialog`, `Table`, `Tabs`, `Field`, `Input`, `Select`, `Badge`). Add a missing one with `npx shadcn@latest add <component>`. Write a custom part only when told to, with `frontend-authoring-custom`.
- Use the texts of the design or the spec word for word. Never invent a label, a heading or a placeholder.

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

A feature holds no failure code. A read failure renders in the error boundary. A query that answers a returned failure draws its message, never `null`. A mutation that draws its failure itself draws `describeFailure(mutation.error)`. Never read a failure status from the data of a mutation, and never make an error reference in the browser.

### The router keeps a page

A person who returns to a page sees it at once, with no `loading.tsx` skeleton.

```ts
// next.config.ts — Next keeps a dynamic page for 0 seconds by default
experimental: { staleTimes: { dynamic: 300 } },
```

```tsx
// A link of the app's own navigation (the side menu, the header) gets the full route
// when the pointer or the focus reaches it, so a usual click shows the page with no skeleton.
<Link
  href={href}
  prefetch={intent ? true : null}   // null: the default prefetch, which stops at loading.tsx
  onPointerEnter={() => setIntent(true)}
  onFocus={() => setIntent(true)}
/>
// Never prefetch={true} from the start: a click before the route arrives leaves the old page on screen with no sign.
```

A kept page never overwrites newer data: TanStack's `hydrate` skips a query whose cache holds newer data.

### Outside clicks

- An outside-click handler of a page component never lists the overlays that it knows: the list breaks with each new part. A portaled layer (a dialog, a select, a popover) sits under `<body>`, outside the page. So a pointer event belongs to the page only when its body-level ancestor contains the root of the component.
- Radix repos only: Radix closes a layer on `pointerdown`, so a `mousedown` handler of the document runs after the layer has left the DOM. Check `!target.isConnected`; a boolean ref cannot bridge that order. Base UI closes on `click` and has no such race.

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

## Review

The rules above, and the Verify list of each recipe that applies, are the review checklist of `review-frontend-feature`.
