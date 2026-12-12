---
name: recipe-form-with-mutation
description: The rules for a form that submits a mutation — one schema, field errors, reset — as annotated examples. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Form with a mutation

For a form where the user enters data and submits it: a create or an edit form, from one field to a full page. Libraries: `react-hook-form`, `@hookform/resolvers/zod`, and the kit's `Field` parts. `recipe-mutation-feedback` applies too: it owns the pending state, the toasts and the invalidation. Each comment in an example is a rule.

## One schema

```ts
// features/products/api/products.schema.ts: it imports only zod (web-structure, rule 9).
// The procedure's input schema is the form's schema too: a second, client-only schema drifts from the procedure.
// The server still validates: it is the authority.
export const createProductSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().max(2000),
});

// features/products/api/products.router.ts
// A schema moved into the schema module changes the router too: write its .input import as code, never as a note.
create: protectedProcedure.input(createProductSchema).mutation(({ ctx, input }) => …),
```

A submit that no procedure takes is a backend gap (`implement-frontend`, team rule "Backend gap").

## The form

```tsx
// features/products/ui/create-product-form.tsx
type Values = z.infer<typeof createProductSchema>;

// A create form has a defaultValues entry for every field.
const form = useForm<Values>({
  resolver: zodResolver(createProductSchema),
  defaultValues: { title: "", description: "" },
});

// An edit form takes the entity's query data through values, never defaultValues, which react-hook-form reads once
// and caches. When the query refetches, the form takes the saved values; keepDirtyValues keeps what the user typed.
const { data: product } = useSuspenseQuery(trpc.products.byId.queryOptions({ id }));
const editForm = useForm<Values>({
  resolver: zodResolver(updateProductSchema),
  values: { title: product.title, description: product.description },
  resetOptions: { keepDirtyValues: true },
});

const create = useMutation(trpc.products.create.mutationOptions({
  // A procedure that can name a field in its failure: the form draws each failure at its field
  // (frontend-standards, "A field fails"). Any other: meta: { failureTitle }.
  meta: { showsOwnFailure: true },
  // A failure never clears or resets the form: the input survives.
  onError: (error) => {
    const { field, message } = describeFailure(error);
    form.setError(field ? (field as Path<Values>) : "root", { message });
  },
  // A create form resets on success, or leaves the page. An edit form does not reset: the invalidated query brings the saved values through values.
  onSuccess: () => {
    toast.success("Product created");
    router.push("/products");
  },
}));

<form onSubmit={form.handleSubmit((data) => create.mutate(data))}>
  {/* Each field is a Controller with the kit's Field parts: they carry the ids, aria-invalid and the error.
      Never a label and an error in hand-written divs. */}
  <Controller
    name="title"
    control={form.control}
    render={({ field, fieldState }) => (
      <Field data-invalid={fieldState.invalid}>
        <FieldLabel htmlFor={field.name}>Title</FieldLabel>
        <Input {...field} id={field.name} aria-invalid={fieldState.invalid} />
        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
      </Field>
    )}
  />
  {/* A failure with no field shows above the submit button. */}
  {form.formState.errors.root && <FieldError errors={[form.formState.errors.root]} />}
  <Button type="submit" disabled={create.isPending}>
    {create.isPending ? <Spinner /> : null} Create product
  </Button>
</form>
```
