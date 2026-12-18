# Components

## Composition

Use the first that works (react.dev, "Passing Data Deeply with Context"):
1. Props.
2. `children`: the parent fills the component.
3. Context, for parts that share state: a compound component.

One job per component. A screen composes components.

```tsx
// src/components/Disclosure.tsx
import { createContext, use, useState, type ReactNode } from "react"
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native"

const Open = createContext<{ open: boolean; toggle: () => void } | null>(null)

function useOpen() {
  const value = use(Open)
  if (!value) throw new Error("Put DisclosureTrigger and DisclosureContent inside <Disclosure>")
  return value
}

export function Disclosure({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const [open, setOpen] = useState(false)
  return (
    <Open value={{ open, toggle: () => setOpen((o) => !o) }}>
      <View style={style}>{children}</View>
    </Open>
  )
}

export function DisclosureTrigger({ children }: { children: ReactNode }) {
  const { open, toggle } = useOpen()
  return (
    <Pressable role="button" aria-expanded={open} onPress={toggle}>
      {children}
    </Pressable>
  )
}

export function DisclosureContent({ children }: { children: ReactNode }) {
  return useOpen().open ? children : null
}
```

- Each `Pressable` has a `role`. A toggle also has `aria-expanded` or `aria-checked`.
- A component used by one feature: `src/features/<feature>/components/`. By two: `src/components/`.

## Design system components

`design-system/components/<Name>/preview.html` shows each variant of a component as classes, such as `sb-btn--primary` and `sb-btn--lg`. `bundle.css` gives each class its values.

- One file per component: `src/components/ui/<Name>.tsx`.
- Each group of variant classes is one prop: `<Button kind="primary" size="lg">`.
- A screen composes these components. It never styles its own button, card or sheet.

## Styles

- `StyleSheet.create` below the component. Inline only a value that changes with state.
- Each color, size, radius and font comes from `src/theme.ts`.
- Take a `style` prop and put it last: `style={[styles.card, style]}`.
- A style that two components repeat becomes a component with a variant prop: `<Label type="title">`.

## Hooks

The React Compiler is on (`experiments.reactCompiler` in `app.json`). Do not write `useMemo`, `useCallback` or `memo`: the compiler memoizes. Use one only for a value that an Effect depends on.

An Effect only syncs with something outside React: a subscription, a native module. In its place (react.dev, "You Might Not Need an Effect"):

| To | Do |
|---|---|
| Get a value from props or state | Compute it in render |
| Reset all state when a prop changes | Pass a different `key` |
| Respond to a press | Do it in the handler |
| Fetch data | `useQuery` (`data.md`) |
| Read an external store | `useSyncExternalStore` |
| Tell the parent | Call its callback in the handler, or lift the state up |
