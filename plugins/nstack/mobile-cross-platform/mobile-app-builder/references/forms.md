# Forms

A form is TanStack Form (`bun add @tanstack/react-form`) with the feature's schema from `input.ts`. The schema is the only check: never write a second check by hand.

The keyboard must never cover the focused field. Once per app, `bunx expo install react-native-keyboard-controller` and wrap the root of `src/app/_layout.tsx` in `<KeyboardProvider>`. Each form sits in a `KeyboardAwareScrollView` (Expo, "Keyboard handling").

```tsx
// src/features/payment-review/screens/NewNoteScreen.tsx
import { useForm } from "@tanstack/react-form"
import { router } from "expo-router"
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput } from "react-native"
import { KeyboardAwareScrollView } from "react-native-keyboard-controller"

import { FieldError } from "@/components/FieldError"
import { ProblemError } from "@/lib/api"

import { useAddNote } from "../data"
import { newNote } from "../input"

export function NewNoteScreen() {
  const add = useAddNote()
  const form = useForm({
    defaultValues: { title: "", body: "" },
    validators: {
      onChange: newNote,
      // The write runs here, so the field errors of a ProblemError show under their fields.
      onSubmitAsync: async ({ value }) => {
        try {
          await add.mutateAsync(newNote.parse(value))
          return null
        } catch (error) {
          if (error instanceof ProblemError) return { form: error.message, fields: error.fields }
          throw error
        }
      },
    },
    onSubmit: () => router.back(),
  })

  return (
    <KeyboardAwareScrollView contentContainerStyle={styles.page}>
      <form.Field name="title">
        {(field) => (
          <>
            <TextInput
              accessibilityLabel="Title"
              value={field.state.value}
              onChangeText={field.handleChange}
              onBlur={field.handleBlur}
              style={styles.input}
            />
            <FieldError errors={field.state.meta.errors} />
          </>
        )}
      </form.Field>
      <form.Subscribe selector={(state) => state.errorMap.onSubmit}>
        {(error) => <FieldError errors={[error]} />}
      </form.Subscribe>
      <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting] as const}>
        {([canSubmit, isSubmitting]) => (
          <Pressable
            role="button"
            disabled={!canSubmit || isSubmitting}
            aria-disabled={!canSubmit || isSubmitting}
            aria-busy={isSubmitting}
            onPress={() => void form.handleSubmit()}
          >
            {isSubmitting ? <ActivityIndicator /> : <Text>Save</Text>}
          </Pressable>
        )}
      </form.Subscribe>
    </KeyboardAwareScrollView>
  )
}
```

`FieldError` is shared by every form. A schema error is an issue with a `message`; a server error is a string.

```tsx
// src/components/FieldError.tsx
export function FieldError({ errors }: { errors: unknown[] }) {
  const text = errors
    .map((error) => (typeof error === "string" ? error : (error as { message?: string } | undefined)?.message))
    .filter(Boolean)
    .join(". ")
  return text ? <Text role="alert" style={styles.error}>{text}</Text> : null
}
```

- `onSubmit` gets the raw input: parse it with the schema before the write, so its transforms (such as `.trim()`) apply.
- The submit button is disabled while it submits: mutations run in parallel, so a double tap sends two writes.
