# Animation

Animate a change the user causes, so they see what happened: a press, a toggle, a row that comes or goes, a sheet, a new screen. An animation never makes the user wait.

| The change | Use (Reanimated 4) |
|---|---|
| A style that changes with state | A CSS transition on an `Animated.View` |
| A loop: a spinner, a pulse | A CSS animation |
| A part of an SVG | A CSS animation in its `animatedProps`, on a prop that Reanimated's "Animating SVG" lists (`cx`, `r`, `d`, `strokeDashoffset`, `opacity`): https://docs.swmansion.com/react-native-reanimated/docs/guides/animating-svg/ |
| A row comes or goes | `entering` / `exiting` on the row |
| It follows a finger or the scroll | A shared value, `useAnimatedStyle`, and a Gesture Handler 3 hook |
| A screen or a sheet | The native stack (`navigation.md`) |

```tsx
import Animated, { css, FadeIn, FadeOut } from "react-native-reanimated"

// Defined outside the component, so it is not built again on each render.
const enter = FadeIn.duration(150)
const exit = FadeOut.duration(150)

<Animated.View style={[styles.chip, { backgroundColor: selected ? colors.navy : colors.page }]} />

<Animated.View entering={enter} exiting={exit}>
  <PaymentRow payment={payment} />
</Animated.View>

// css.create is the StyleSheet.create of Reanimated: StyleSheet.create has no type for the transition props.
const styles = css.create({
  chip: { transitionProperty: "backgroundColor", transitionDuration: 150 },
})
```

## Rules

- Animate `transform`, `opacity` and colors (on an SVG part, the props of the row above). Never `width`, `height`, `top`, `left`, `margin` or `padding`: these run layout on every frame (Reanimated, "Performance").
- Never read `sharedValue.value` in render: it blocks the JS thread.
- Never the `Animated` API of `react-native`.
- Gestures: the Gesture Handler 3 hooks (`usePanGesture`, `useTapGesture`), with `onActivate` and `onDeactivate`. Not `Gesture.Pan()`.
- Reduced motion: layout animations follow the phone's setting by themselves. A CSS loop does not: skip it when `useReducedMotion()` is true.
- Shared element transitions are experimental in Reanimated 4.7: do not use them.

## Check that it is smooth

1. Open the dev menu, then "Toggle performance monitor". During the animation, the UI and JS frame rates stay at the screen's rate.
2. A drop in a debug build only: confirm it in a release build (`bun run build:ios` or `bun run build:android`) before you change code. Debug builds are slower.
3. The JS rate drops: the Profiler of React Native DevTools shows which component re-renders.
