# Navigation

A file in `src/app/` only names its screen:

```tsx
// src/app/payments/[id].tsx
export { PaymentScreen as default } from "@/features/payment-review/screens/PaymentScreen"
```

| Need | Use |
|---|---|
| Screens that push | `Stack` from `expo-router`. Never `expo-router/js-stack`: it gives up the native transitions. |
| Tabs | `NativeTabs` from `expo-router/native-tabs`. At most 5 on Android. A tab is never added or removed at runtime. |
| A sheet | A route with `presentation: "formSheet"` and `sheetAllowedDetents` in ascending order, at most 3 on Android. Android shows no header in a sheet: put the title in the screen. |
| A modal | A route with `presentation: "modal"`. |
| Go to a screen | `<Link href={...} asChild>` around a `Pressable`, or `router.navigate(href)`. |
| A dynamic route | `href={{ pathname: "/payments/[id]", params: { id } }}`. Typed routes check it. |
| Read params | `useLocalSearchParams<{ id: string }>()`. Not `useGlobalSearchParams`: it re-renders on each route change. |
| Signed-in screens only | Wrap them in `<Stack.Protected guard={signedIn}>`. |

```tsx
// src/app/_layout.tsx, inside the providers
<Stack screenOptions={{ headerShown: false }}>
  <Stack.Screen name="payments/new" options={{ presentation: "formSheet", sheetAllowedDetents: [0.5, 1] }} />
</Stack>
```

- Keep the native transition of each screen. Set `animation` only when the design shows another.
