---
name: recipe-edit-surfaces
description: The rules for an edit surface — inline edit, dialog, sheet or page, and the choice between them — as annotated examples. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Edit surfaces — inline, dialog, sheet, page

For a change to data outside a form page of its own, and for the choice of the surface it lives in. The form inside comes from `recipe-form-with-mutation`, and the feedback of the write from `recipe-mutation-feedback`. Each comment in an example is a rule. The examples use Base UI; a repo still on Radix uses the Radix call that each note names.

## Pick the surface

- **One field, with instant feedback** (a status, a title, a toggle): an inline edit that saves on commit.
- **A short task the user does now and then, in one context**, with nothing outside it to consult: a dialog. Content that needs more space than a large dialog is a page, never a bigger dialog.
- **A task the user repeats often**, or one that needs information or navigation outside it: its own page.
- **A quick look beside the page** (an order, from a list): a sheet. Small direct actions in it are fine. A create or edit form never goes in a sheet: it is a dialog when short, a page when long.
- **A maximized panel** is `recipe-expanded-panel`: never a hand-made fullscreen takeover for an edit.

## A dialog

```tsx
const EditProductFields = dynamic(() => import("./edit-product-fields")); // heavy dialog content loads with next/dynamic

const [open, setOpen] = useState(false);
const form = useForm<Values>({ … }); // recipe-form-with-mutation
const update = useMutation(trpc.products.update.mutationOptions({
  meta: { failureTitle: "Couldn't update the product" },
  // The dialog closes on success, after the mutation settles: never before.
  onSuccess: () => {
    toast.success("Product updated");
    setOpen(false);
  },
}));

// The edit dialog is controlled, with the form inside it.
// Esc and Cancel close and discard. A click outside never discards typed input: it does nothing while the form is dirty.
// Radix: <DialogContent onInteractOutside={(e) => { if (form.formState.isDirty) e.preventDefault(); }}>.
<Dialog open={open} onOpenChange={setOpen} disablePointerDismissal={form.formState.isDirty}>
  <DialogContent>…<EditProductFields form={form} /></DialogContent>
</Dialog>
```

Closing a dialog, a sheet or any overlay leaves the page beneath it as it was: a page handler that closes on an outside click follows `frontend-standards` ("Outside clicks").

## A dialog opened from a menu

```tsx
// The row owns the open state, and the menu item opens the dialog (Radix: onSelect in place of onClick).
// The whole dialog renders outside the menu, with no DialogTrigger: a menu unmounts its content when it closes,
// and a dialog inside it would unmount with it.
const [deleteOpen, setDeleteOpen] = useState(false);

<DropdownMenu>
  <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Row actions" />}>…</DropdownMenuTrigger>
  <DropdownMenuContent>
    <DropdownMenuItem onClick={() => setDeleteOpen(true)}>Delete</DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>

{/* A destructive confirm is an AlertDialog. The body states the consequence. The title and the confirm button
    name the same action, a verb and its object, never "OK", "Yes", "Confirm" or "Done". The button has the destructive variant. */}
<AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
  <AlertDialogContent>
    <AlertDialogTitle>Delete product?</AlertDialogTitle>
    <AlertDialogDescription>Its orders keep their lines, but no one can order it again.</AlertDialogDescription>
    <AlertDialogCancel>Cancel</AlertDialogCancel>
    <AlertDialogAction variant="destructive" onClick={() => remove.mutate({ id })}>Delete product</AlertDialogAction>
  </AlertDialogContent>
</AlertDialog>
```

## An inline edit

```tsx
// One component owns one piece of state, editing: never a mode of the page.
function InlineTitle({ product }: { product: Product }) {
  const [editing, setEditing] = useState(false);
  // The variables tier of recipe-mutation-feedback: the new value shows at once, a small spinner marks the save,
  // and a failure brings the old value back.
  const rename = useMutation(trpc.products.rename.mutationOptions({ meta: { failureTitle: "Couldn't rename the product" }, … }));
  const title = rename.isPending ? rename.variables.title : product.title;

  // A click, or Enter on the focused value, opens the input. Blur or Enter commits; Esc reverts.
  if (!editing) return <Button variant="ghost" onClick={() => setEditing(true)}>{title}</Button>;
  return <Input aria-label="Title" defaultValue={title} autoFocus onBlur={commit} onKeyDown={commitOnEnterRevertOnEscape} />;
}
```
