---
name: frontend-standards
description: The rules for frontend code in Next.js + tRPC + TanStack Query v5 + shadcn/Tailwind apps — shadcn composition, semantic tokens, responsive breakpoints, hooks discipline, the prefetch + useSuspenseQuery data path, loading/error UI. Use when you write or review frontend code — any page, component, form, table, dialog, or chat surface; any query, mutation, or styling — or when you diagnose slow pages, waterfalls, duplicate fetches, spinner problems, or layout breakage. Identify what you are building, load the matching recipe, and build to the rules.
---

# Frontend Standards

Stack: **Next.js App Router + tRPC + TanStack Query v5 + shadcn/ui
(+ Base UI) + Tailwind CSS**. A repo that is still on Radix keeps
Radix until it migrates. When code in the repo disagrees with a
rule here, the rule wins. Assume existing repo patterns are wrong
until they match this skill.

The `web-structure` skill owns the feature tree and every
file-placement rule. If it is not already in your context, invoke
it before you place a file.

## The catalog — building X → recipe

Each recipe is a skill of its own, and no agent preloads one.
Walk the catalog row by row, then invoke the recipe skill of
every row that matches before you write or review code. No row
matches? Build from the rules below and tell the developer which
recipe is missing.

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

Authoring a genuinely new compound component (own state, keyboard
map, a `render` prop)? The `frontend-authoring-custom` skill holds the
rules. The one-time tRPC + TanStack wiring lives in the
`frontend-wiring` skill. Invoke the one the work touches before
you write or review that code.

## Rules

Each rule lives here once — recipes give the build order and do
not restate them. This list is also the review checklist.

### Compose shadcn — never hand-roll

1. Use the installed shadcn primitives (`Button`, `Card`,
   `Dialog`, `Table`, `Tabs`, `Form`, `Input`, `Select`, `Badge`,
   …). Need one that is not installed?
   `npx shadcn@latest add <component>`. Build custom only when
   explicitly instructed — then follow
   the `frontend-authoring-custom` skill.
2. Never hand-edit a primitive's source. Regenerate with
   `npx shadcn@latest add --overwrite`.
3. Composition distributes responsibility across cooperating
   components. A component that handles data, state and rendering
   for more than one concern is a monolith. The test, on every
   component: list the concerns it owns — each data source,
   mutation, and interaction. It keeps one, the one its name
   says. Every other concern becomes a cooperating component that
   owns its own data and state; a Root holds only the state the
   parts share, through context or props. Props are not the only
   sign: concerns hidden in hooks and handlers count the same.
   Rendering named parts does not pass the test; owning one
   concern does. State has the same test: for each piece of
   state, find every component that renders it and put the state
   in their closest common parent. State that one child renders
   belongs in that child, not in the Root.
4. Use the component's own API: `variant`/`size` for
   permutations, compound parts as intended. Do not recreate what
   a prop already does. The inverse holds too: never fight the
   API. A primitive whose variants style its own children (shadcn
   `Field`'s vertical orientation gives every direct child
   `w-full`) is not a generic layout box — do not repurpose it as
   a layout row, and do not override its axis with your own flex
   classes. Layout rows are plain `div`s; a form primitive's
   direction is chosen through its `orientation` prop.
5. Feature components follow the kit's anatomy. When one grows
   sections, name its parts with the standard vocabulary —
   `Trigger` (initiates), `Content` (the shown/hidden body),
   `Header`/`Body`/`Footer` (structure), `Title`/`Description`
   (text).
6. Composition over configuration. Compose with `children`/slots;
   a component collecting boolean/config props, or collecting
   hooks and handlers for concerns beyond its name, is a monolith
   forming — give the call site parts instead:

```tsx
// Wrong: config props multiply forever
<OrderCard compact hideActions withBadge badgeTone="warn" />

// Right: the call site composes what it needs
<OrderCard>
  <OrderCardHeader>
    <Badge variant="outline">Shipped</Badge>
  </OrderCardHeader>
  <OrderCardBody />
</OrderCard>
```

7. Expose component state for styling through data attributes,
   never through per-state className props. `data-open` styled
   with `data-open:…` (Radix: `data-state="open"`); `data-slot="card-header"`
   for parent targeting. Props carry variants, sizes, and
   behavior — not styling hooks for each internal state.
8. A part renders as another element through its `render` prop
   (Radix: `asChild`). A button never contains a button: put
   interactive controls beside a trigger, not inside it.
9. Preserve copy verbatim. Do not invent labels, headings, or
    placeholder text that were not described; ask only when
    genuinely ambiguous.

### Tokens, scale, and class construction

10. Build class lists with `cn(...)` in this order: base styles,
    then variant styles, then conditional (state) styles, then
    the caller's `className` last so it can override.
11. Never build class names from template literals
    (`` `text-${tone}-600` ``, `` `bg-[${color}]` ``): Tailwind
    scans source as plain text, so a class that never appears
    whole is never generated. A prop with a fixed set of values
    maps each value to a complete class string — a lookup object
    or CVA variants, defined outside the component body, with
    semantic tokens (`{ danger: "text-destructive",
    neutral: "text-muted-foreground" }`). Only a value with no
    fixed set (a user-picked color) goes through a CSS variable:
    `className="bg-[var(--tone)]"`, the variable set on the
    element's `style`.

### Responsive — every form factor, breakpoint utilities only

Breakpoints apply at that width **and up**: `sm` 640 · `md` 768 ·
`lg` 1024 · `xl` 1280. Unprefixed = all sizes; `sm:` means "at
the small breakpoint and up," never "on mobile."

12. Design each form factor, do not scale one into another.
    Author mobile first, then layer `sm:`/`md:`/`lg:`
    deliberately. Verify at **375, 768, 1024, and 1440** — 1024
    (`lg`) is where scaled-desktop layouts break.
13. Use breakpoint variants only — no container queries. To style
    one range, stack with `max-*`: `md:max-lg:flex`.
14. Fluid, not fixed: `grid-cols-1 md:grid-cols-2 lg:grid-cols-3`,
    `flex-col md:flex-row`. No fixed widths that overflow a
    narrower form factor.
15. Wide content (tables, code, diagrams) scrolls inside its own
    `overflow-x-auto` container. The page never scrolls
    horizontally.

### Hooks discipline — the default is none

16. `useEffect` runs only code that "should run *because* the
    component was displayed to the user", to synchronize with an
    external system (subscription, DOM API, analytics). Naming
    the server as the external system does not pass. Walk every
    effect in the diff through two tests; one hit rewrites it:
    a. It reaches the network for data the tree renders (a
       record, an id, a session, a thread). React: frameworks
       "provide more efficient built-in data fetching mechanisms
       than writing Effects directly". Here that mechanism is
       rules 25–27: the server produces the data before render
       and the client reads it with `useSuspenseQuery`. An
       effect never requests what the screen needs to start.
    b. It calls a callback prop with data or state ("Avoid:
       Passing data to the parent in an Effect"; "Avoid: The
       onChange handler runs too late"). The parent fetches and
       passes the data down, or the update runs in the event
       handler that caused it.
17. A side effect triggered by a user action runs in that event
    handler — never modeled as state plus an effect that watches
    it.
18. Effect dependencies are primitives (`[user.id]`), not objects
    (`[user]`) — objects re-run the effect on every unrelated
    change.
19. `useMemo`/`useCallback` are performance tools for measured,
    expensive work or referential stability a consumer requires.
    Wrapping a small object literal or a trivial computation is
    noise — the default is no memoization.
20. No derived state in `useState`. State holds what the user
    did, not what can be computed from it.

### Accessibility — do not undo what the primitives give

21. Use the right primitive (a `Dialog`, not a styled `div`);
    keep semantic elements; never strip `aria-*` or roles from
    shadcn parts.
22. Inputs get `<label>`s, not placeholders-as-labels, also the
    kit's `<Input />`.
23. Do not convey meaning by color alone; keep the
    `:focus-visible` ring.
24. Touch targets are at least 44×44px — pad small icon buttons
    rather than shrinking the hit area.

### Data — the golden path

Kick off the query on the **server** (no `await`), stream it, and
read it in the client with `useSuspenseQuery`. The Suspense
fallback shows meanwhile. The client never re-fetches what the
server started.

```tsx
export default async function Page() {
  prefetch(trpc.users.funnel.queryOptions({ period: "30d" })); // fire, don't await
  prefetch(trpc.users.table.queryOptions({ page: 1 }));        // fires in parallel
  return (
    <HydrateClient>
      <Suspense fallback={<FunnelCardsSkeleton />}><FunnelCards /></Suspense>
      <Suspense fallback={<UsersTableSkeleton />}><UsersTable /></Suspense>
    </HydrateClient>
  );
}
```

25. The page `prefetch`es every query its tree renders, wrapped
    in `HydrateClient`.
26. Server `prefetch` and client `useSuspenseQuery` call the
    **identical** `trpc.x.queryOptions(input)`. A mismatched
    input is a cache miss and a refetch.

### Choosing the read primitive

27. `useSuspenseQuery` for prefetched data. `useQuery` only for
    data fetched **after** mount (user-triggered, dependent on
    client state), with its own loading state — Next.js does not
    suspend for `useQuery`, so it renders `pending` and opts out
    of server-rendering.
28. Several values that belong to one screen section (metrics,
    counts): one aggregating procedure, one `useSuspenseQuery`,
    one cache entry. Inside the procedure, prefer one SQL
    statement (`COUNT(*) FILTER (WHERE …)`); when one statement
    cannot produce them, run the queries in parallel server-side
    (`Promise.all` on the repo calls) and return one object. The
    fan-out lives next to the database, never across the network.
29. Several genuinely independent sources in one component: one
    `useSuspenseQueries` (or `useQueries` for a variable count).
    Never stack `useSuspenseQuery` calls — the first suspends
    before the second starts.
30. Server Components are for prefetch only. Do not render query
    data in a Server Component — that copy is detached from the
    query client and desyncs after the client revalidates. Never
    use a Server Action as a `queryFn` — Server Actions run
    serially.

### Parallelism and duplicate fetches

31. Independent fetches start together. Fire all
    prefetches/promises first; if you must await, `Promise.all` —
    never sequential awaits for independent data.
32. Awaits that are not queries — `auth()`, `cookies()`, feature
    flags — get their parallelism from composition: sibling async
    components await their own data. A layout that awaits
    `auth()` and then renders a page awaiting a flag check has
    serialized the two; give each its own component, or start
    both promises before awaiting. tRPC queries are not this
    rule's business — rules 25 and 31 already run them in
    parallel.
33. No per-row queries. A list that runs one query per row is an
    N+1; return the rows with their joined data from one list
    procedure.
34. Two components reading the same `queryOptions` is not a
    duplicate fetch — the cache deduplicates by key. Do not lift
    query results into props or context to "save" a fetch.
35. On the server, `getQueryClient` is wrapped in React
    `cache()`, so all prefetches in one request share one client.
    Never construct a second QueryClient per request.

### Caching

36. Set a non-zero `staleTime` (30–60s; higher for reference
    data). The default `0` refetches immediately after hydration,
    wasting the prefetch.
37. Leave `gcTime` at its default (5m) unless a screen provably
    needs longer retention.
38. One freshness layer for the data; the router keeps the page.
    TanStack owns the data's freshness: never configure Next
    `fetch` caching or a route `revalidate` for these queries. The
    router's client cache is a different layer: it keeps a page
    the user has seen, so a return shows it at once, with no
    `loading.tsx` skeleton. Next keeps a dynamic page for 0
    seconds by default, so set it in `next.config.ts`:
    `experimental: { staleTimes: { dynamic: 300 } }`. The links of
    the app's own navigation (the side menu, the header) set
    `prefetch={intent ? true : null}`, and `onPointerEnter` and
    `onFocus` set `intent` (Next.js prefetching guide). In view,
    the default prefetch stops at `loading.tsx`: a slow click
    shows the skeleton at once. On intent the full route comes: a
    usual click shows the page with no skeleton. Never set
    `prefetch={true}` from the start: a click before the route
    arrives leaves the old page on screen with no sign.
    A kept page never overwrites newer data: TanStack's `hydrate`
    skips a query whose cache holds newer data.

### Streaming — and when not to

39. Wrap independent sections in their own `<Suspense>` so fast
    sections paint while slow ones stream.

### Loading UI

40. Derive the skeleton from the real component: copy its
    container, grid, and sizing classes; replace content with the
    `Skeleton` primitive. Same column count, same card sizes —
    zero layout shift on swap. A mismatched skeleton is worse
    than a spinner.
41. One skeleton per boundary. A component under a Suspense
    boundary renders no spinner of its own.
42. Keep runtime data out of `layout.tsx` (`cookies()`,
    `headers()`, uncached fetches) — a layout that blocks defeats
    `loading.tsx`. Fetch in the page, or give the layout's
    dynamic part its own boundary.

### Error UI

43. Isolate a failing section with an inner
    `react-error-boundary` around its `<Suspense>`, so one broken
    card does not take the page.
44. A feature holds no failure code. A read failure renders in the
    boundary; a query that answers a returned failure draws its
    message, never `null`. A mutation that draws its failure itself
    draws `describeFailure(mutation.error)`. Never read a failure
    status from the data of a mutation, and never make an error
    reference in the browser.

### Optimistic updates

45. Use optimism for instant-feel mutations the user expects to
    succeed (toggle, rename, reorder). Do not use it for
    destructive or irreversible actions — those wait for the
    server.
46. Default: variables-only. Render the pending row from the
    mutation's `variables` + `isPending`; no cache writes; it
    reconciles itself on settle. A switch or checkbox is the
    exception: it follows every click at once, so it is never
    `disabled={isPending}` (which dims it) and never drops a click.
    It writes the cache, queues its saves in one `scope`, and
    refetches only after the last save — the
    `recipe-mutation-feedback` skill, step 8, has the pattern.
47. Cache-write optimism only when other components must reflect
    the change immediately, and always in this order: cancel,
    snapshot, set, rollback on error, invalidate in `onSettled`.
    The worked pattern with the v5 signatures lives in
    the `recipe-mutation-feedback` skill, step 6.

### Secondary surfaces

48. Modals, drawers, tabs, and detail panels get page treatment:
    prefetch their data on the trigger's hover/focus
    (`queryClient.prefetchQuery(trpc.x.queryOptions(input))`) and
    open them against the same cache — never an ad-hoc fetch with
    a fresh spinner.
49. Load heavy panel components with `next/dynamic` and prefetch
    their data on hover, so opening is instant despite the lazy
    code.

### Portals and dismissal

50. An outside-click handler on a page component tests
    structurally, never by enumerating overlay surfaces. A
    portaled layer (dialog, select, popover content) is a direct
    child of `<body>`; a pointer event belongs to the page only
    when its body-level ancestor contains the component's root.
    An enumerated list of known overlays silently breaks with
    every new primitive — the same collapse bug ships again and
    again that way.
51. Guard dismissal races by target identity: when a layer
    dismisses on `pointerdown` (Radix does), a document `mousedown`
    handler runs after the closing layer has detached its node —
    check `!target.isConnected`. A boolean ref cannot bridge that
    event ordering.

### Types


### State machines

52. A view that depends on a stage reads the machine's snapshot
    through `matches`, `hasTag` or `getMeta`, never a status string
    or a table keyed by it. The `state-machines` skill owns the
    machine, its restore with `snapshot`, and the selectors.

### The clock

53. A component never reads the clock in a render or in a
    `useState` initializer (`Date.now()`, `new Date()`) for a text
    it draws ("12 min ago", "Active now"). The server draws the
    text from its clock and the browser from its own when it
    hydrates: when the two differ, React throws error 418. The
    root layout (a server component) passes its time to one
    client provider, and one hook returns that time while the
    page hydrates and the time of the mount after it:

```tsx
const serverTime = use(ServerTime); // the provider's value
const [mountTime] = useState(() => Date.now());
return useSyncExternalStore(
  subscribe, // () => () => {}
  () => mountTime,
  () => serverTime ?? mountTime,
);
```

    (React, `useSyncExternalStore`, "Adding support for server
    rendering".) The flow that proves it sets the clock of the
    browser ahead: `page.clock.setFixedTime(...)`.

## Gates

Run before a commit, and show the output.

1. `pnpm lint` exits `0` in the app root. It checks the rules that are not in this list.

## Review

Rules 1–53, plus the Verify list of every recipe skill, are this
skill's review checklist — run by the `review-frontend-feature`
skill. The review decides from the diff which catalog rows
apply; no recipe that applies is skipped.
