import { useSyncExternalStore } from "react"
import { StyleSheet, Text } from "react-native"
import Animated, { Easing, FadeInDown, FadeOutDown } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { colors, radius, spacing } from "@/theme"

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
const TOAST_ENTER = FadeInDown.duration(300).easing(EASE_OUT)
const TOAST_EXIT = FadeOutDown.duration(250).easing(EASE_OUT)

let current: string | null = null
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
const set = (message: string | null) => {
  current = message
  listeners.forEach((listener) => listener())
}

export function showToast(message: string) {
  set(message)
  setTimeout(() => set(null), 4000)
}

export function Toast() {
  const insets = useSafeAreaInsets()
  const message = useSyncExternalStore(subscribe, () => current)
  if (message === null) return null
  return (
    <Animated.View
      entering={TOAST_ENTER}
      exiting={TOAST_EXIT}
      style={[styles.toast, { position: "absolute", bottom: insets.bottom + spacing.md, left: spacing.md, right: spacing.md }]}
    >
      <Text style={styles.text}>{message}</Text>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  toast: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.label },
  text: { color: colors.systemBackground }
})
