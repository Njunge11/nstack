import { Color } from "expo-router"
import { Platform } from "react-native"

export const colors = {
  label: Platform.select({ ios: Color.ios.label, android: Color.android.dynamic.onSurface, default: "#000000" })!,
  secondaryLabel: Platform.select({ ios: Color.ios.secondaryLabel, android: Color.android.dynamic.onSurfaceVariant, default: "#3c3c43" })!,
  separator: Platform.select({ ios: Color.ios.separator, android: Color.android.dynamic.outlineVariant, default: "#c6c6c8" })!,
  systemBackground: Platform.select({ ios: Color.ios.systemBackground, android: Color.android.dynamic.surface, default: "#ffffff" })!,
  systemBlue: Platform.select({ ios: Color.ios.systemBlue, android: Color.android.dynamic.primary, default: "#007aff" })!,
  onTint: "#ffffff"
}

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const
export const radius = { sm: 8, md: 12, lg: 16, full: 9999 } as const
