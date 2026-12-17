# Writes

Each write is a `useMutation` in `data.ts`. On success it invalidates the feature's queries and returns that promise, so `isPending` stays true until the screen has fresh data (TanStack Query, "Invalidations from Mutations").

```ts
export function useAddNote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (json: NewNote) => call(api["payment-review"].notes.$post({ json })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["payment-review"] }),
  })
}
```

- While `isPending`, disable the control that started the write.
- On error, show `error.message` next to that control.

## Optimistic updates

Use one when the user would wait for a result that the server almost never refuses: a toggle, a rename, a reorder. Never for a write that a rule the user cannot see may refuse, such as a payment.

Shown in one place: render `variables` while the write is pending.

```tsx
const toggle = useToggleDone()
const done = toggle.isPending ? toggle.variables.done : task.done
```

Shown in several places: change the cache, and roll back on error.

```ts
export function useToggleDone() {
  const queryClient = useQueryClient()
  const { queryKey } = tasksQuery()
  return useMutation({
    mutationFn: (task: { id: number; done: boolean }) =>
      call(api.tasks[":id"].$patch({ param: { id: String(task.id) }, json: { done: task.done } })),
    onMutate: async (task) => {
      await queryClient.cancelQueries({ queryKey })
      const before = queryClient.getQueryData(queryKey)
      queryClient.setQueryData(queryKey, (old) => old?.map((t) => (t.id === task.id ? { ...t, done: task.done } : t)))
      return { before }
    },
    onError: (_error, _task, result) => queryClient.setQueryData(queryKey, result?.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })
}
```

`cancelQueries` comes first: a refetch that lands later would overwrite the optimistic value.
