---
name: recipe-mutation-feedback
description: The rules for mutation feedback — pending state, toasts, optimistic updates, undo — as annotated examples. Use when you build or review any write, form or not. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Mutation feedback

For what the user sees while a write runs: pending, success, failure, an optimistic change, undo. It covers every mutation: a form, a row action, a toggle, an inline button. Library: `sonner`, through the kit's toaster. Each comment in an example is a rule.

## Pick a tier for each mutation

Each mutation shows by its shape which tier it is on:

- **Default: pending, then a toast.** Right for most writes.
- **Optimistic from the variables.** A quick action the user expects to succeed: a toggle, a rename, a reorder.
- **Optimistic in the cache.** Only when other components must show the change at once, and the variables tier cannot.
- **Destructive or irreversible.** Never optimistic. It confirms first with an `AlertDialog` (`recipe-edit-surfaces`), then runs on the default tier.

## The default tier

```tsx
const archive = useMutation(trpc.products.archive.mutationOptions({
  meta: { failureTitle: "Couldn't archive the product" },
  // Success names the action and its object, in the past tense. Every write shows its outcome: none is silent.
  // onSuccess never reads a failure status: the query client's handler shows each failure.
  onSuccess: () => toast.success("Product archived"),
  // Invalidate in onSettled, never in onSuccess: it must also run after an error and a rollback.
  onSettled: (_d, _e, _v, _r, context) => context.client.invalidateQueries(trpc.products.list.queryFilter()),
}));

// The control that fired the write is disabled and shows a spinner while it runs, never a page overlay.
// A second click is an accidental repeat: on a write that is not idempotent (a comment, an invite) the server
// runs it again, and only the UI knows it was one intent.
<Button onClick={() => archive.mutate({ id })} disabled={archive.isPending}>
  {archive.isPending ? <Spinner /> : null} Archive
</Button>
```

## Optimistic from the variables

```tsx
// The pending item renders from the mutation's own state, with no cache write. The settle reconciles it.
const addTag = useMutation(trpc.tags.add.mutationOptions({ … }));
const tags = [...data.tags, ...(addTag.isPending ? [{ ...addTag.variables, pending: true }] : [])];
```

## Optimistic in the cache

```ts
// promo.list takes no input, so queryFilter().queryKey is its exact key.
// For a list cached under inputs: trpc.x.list.queryKey(input), or getQueriesData and setQueriesData
// with the filter for every cached input. queryFilter() with no input matches every input: it suits cancel and invalidate.
const filter = trpc.promo.list.queryFilter();
useMutation(trpc.promo.markPaid.mutationOptions({
  meta: { failureTitle: "Couldn't mark the promo paid" },
  // The order is fixed: cancel, snapshot, set, roll back on error, invalidate on settle.
  onMutate: async (vars, context) => {
    await context.client.cancelQueries(filter); // first: a slow refetch would overwrite the optimistic value
    const prev = context.client.getQueryData(filter.queryKey);
    context.client.setQueryData(filter.queryKey, apply(prev, vars));
    return { prev }; // arrives in onError and onSettled as onMutateResult
  },
  onError: (_e, _v, onMutateResult, context) => {
    if (onMutateResult) context.client.setQueryData(filter.queryKey, onMutateResult.prev); // undefined when onMutate threw
  },
  onSettled: (_d, _e, _v, _r, context) => context.client.invalidateQueries(filter),
}));
```

## Undo

```tsx
// Undo only for a reversible write. The write commits at once, and the toast's action runs the inverse mutation:
// never a delayed commit. An irreversible write confirms first instead.
toast.success("Product archived", {
  action: { label: "Undo", onClick: () => unarchive.mutate({ id }) },
});
```

## A switch or checkbox that saves on click

Only for a control that holds a value the user flips. Every other write keeps the rules above: its button disables while pending, and its cache write rolls back on error.

```tsx
// The control follows every click at once, and its handler never drops a click: a dropped click leaves it on a value
// the user did not pick. Setting a value is idempotent, so every click sends its save.
const filter = trpc.products.list.queryFilter();
const toastId = `featured-${id}`;
const setFeatured = useMutation(trpc.products.setFeatured.mutationOptions({
  // One scope for each control: its saves run one after another in click order, so the last click is the last write.
  // onMutate still runs at once for each click.
  scope: { id: toastId },
  meta: { failureTitle: "Couldn't change the product" }, // the handler gives this toast the scope.id: one toast per control
  // The cache tier: the control reads the cache, so it moves at once.
  // No rollback here: restoring the snapshot would also undo the clicks after it. The last onSettled refetches what the server holds.
  onMutate: async ({ featured }, context) => {
    await context.client.cancelQueries(filter);
    context.client.setQueryData(filter.queryKey, (rows) => rows?.map((row) => (row.id === id ? { ...row, featured } : row)));
  },
  // The success toasts of one control share one id, so each click replaces the last toast.
  onSuccess: (_d, { featured }) => toast.success(featured ? "Product featured" : "Product unfeatured", { id: toastId }),
  // Refetch only after the last save of the procedure (the settling save still counts): a refetch between two saves
  // flips the control back for a moment.
  onSettled: (_d, _e, _v, _r, context) => {
    if (context.client.isMutating({ mutationKey: trpc.products.setFeatured.mutationKey() }) === 1) {
      return context.client.invalidateQueries(filter);
    }
  },
}));

<Checkbox checked={row.featured} onCheckedChange={(featured) => setFeatured.mutate({ id, featured: featured === true })} />
```
