import { type DimensionValue, StyleSheet, Text, View } from "react-native"
import { colors, radius, spacing } from "@/theme"

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={styles.text}>{message}</Text>
      <Text style={styles.action} onPress={onRetry}>Try again</Text>
    </View>
  )
}

export function InlineError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <Text style={styles.label} onPress={onRetry}>{message} Tap to try again.</Text>
}

export function EmptyState({ message }: { message: string }) {
  return <View style={styles.center}><Text style={styles.text}>{message}</Text></View>
}

export function OfflineState() {
  return <View style={styles.center}><Text style={styles.text}>No network. The data loads when the network returns.</Text></View>
}

export function Skeleton({ width }: { width: DimensionValue }) {
  return <View style={[styles.skeleton, { width }]} />
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg, gap: spacing.sm },
  text: { color: colors.label, textAlign: "center" },
  action: { color: colors.systemBlue },
  label: { color: colors.secondaryLabel, padding: spacing.sm, textAlign: "center" },
  skeleton: { height: spacing.md, borderRadius: radius.sm, backgroundColor: colors.separator }
})
