---
name: recipe-data-table
description: The rules for a data table — columns, sorting, pagination, row actions — as annotated examples. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Data table

For a table of rows with columns, sorting, pages and row actions. A data table is a list that the user narrows, so `recipe-search-and-filters` applies too: the URL owns `page`, `sort` and the filters, and the server narrows the rows. This recipe adds the table layer. Each comment in an example is a rule.

Library: `@tanstack/react-table` v9 with the kit's `Table` parts. This recipe is the one table standard: never adopt or revive a table abstraction that the codebase already has. A repo with an unused v8 install upgrades first, with `pnpm add @tanstack/react-table@^9`.

## Columns

```tsx
// features/products/ui/products-columns.tsx: the features and the columns in their own module.
// v9 only: never the v8 API (useReactTable, getCoreRowModel(), getSortedRowModel(), getPaginationRowModel()).
import { createColumnHelper, tableFeatures } from "@tanstack/react-table";

// The URL owns sort and page, so the table registers no sorting or pagination feature.
export const features = tableFeatures({});
// The row type is the output type of the list procedure.
const helper = createColumnHelper<typeof features, Product>();

export const columns = helper.columns([
  helper.accessor("title", {
    // A header sorts only when its key is in the sort literal of the procedure: the backend sorts, or the column does not.
    header: () => <SortableHeader field="title">Title</SortableHeader>,
  }),
  helper.accessor("status", {
    header: "Status",
    cell: ({ row }) => <Badge variant="outline">{row.original.status}</Badge>,
  }),
  // Row actions are a display column: a DropdownMenu whose items run mutations (recipe-mutation-feedback).
  helper.display({ id: "actions", cell: ({ row }) => <ProductRowActions product={row.original} /> }),
]);

// The arrow of the header reads the current sort from the same URL state.
function SortableHeader({ field, children }: { field: Sort; children: ReactNode }) {
  const [{ sort }, setParams] = useQueryStates(productsListParams);
  return (
    <Button variant="ghost" onClick={() => setParams({ sort: field, page: 1 })}>
      {children} {sort === field && <ArrowDown aria-hidden />}
    </Button>
  );
}
```

## The table

```tsx
// The rows come sorted, narrowed and paged from the server. Register no row model
// (sortedRowModel, filteredRowModel, paginatedRowModel): the table then shows the rows in the server's order.
// A table that drives its headers through rowSortingFeature sets manualSorting: true, reads the URL's sort
// in state.sorting and writes it back in onSortingChange. With rowPaginationFeature: manualPagination and rowCount.
const table = useTable({ features, columns, data: rows });

// With zero rows, the table shows one of the two empty states of recipe-search-and-filters, not an empty table.
if (rows.length === 0) return isNarrowed ? <NoMatches onClear={() => setParams(null)} /> : <ProductsEmpty />;

// The kit's Table parts and <table.FlexRender />: never hand-written <table> markup.
<Table>
  <TableHeader>
    {table.getHeaderGroups().map((group) => (
      <TableRow key={group.id}>
        {group.headers.map((header) => (
          <TableHead key={header.id}><table.FlexRender header={header} /></TableHead>
        ))}
      </TableRow>
    ))}
  </TableHeader>
  <TableBody>
    {table.getRowModel().rows.map((row) => (
      <TableRow key={row.id}>
        {/* getAllCells is core. getVisibleCells exists only with columnVisibilityFeature. */}
        {row.getAllCells().map((cell) => (
          <TableCell key={cell.id}><table.FlexRender cell={cell} /></TableCell>
        ))}
      </TableRow>
    ))}
  </TableBody>
</Table>
```

## Pages

```tsx
// search-params.ts: export const serializeProductsListParams = createSerializer(productsListParams);
// Each link is an <a> with a real href, and its click stays a client update.
const link = (page: number) => ({
  href: serializeProductsListParams({ ...params, page }),
  onClick: (e: React.MouseEvent) => { e.preventDefault(); setParams({ page }); },
});
const pageCount = Math.ceil(total / pageSize); // from the server's total

// The kit's one Pagination family, composed from its parts: never a second pagination component.
// It takes no page or onPageChange prop.
<Pagination>
  <PaginationContent>
    <PaginationItem>
      <PaginationPrevious {...link(Math.max(1, params.page - 1))} aria-disabled={params.page <= 1} />
    </PaginationItem>
    {pages.map((p) => (
      <PaginationItem key={p}>
        <PaginationLink {...link(p)} isActive={p === params.page}>{p}</PaginationLink>
      </PaginationItem>
    ))}
    …
  </PaginationContent>
</Pagination>
```
