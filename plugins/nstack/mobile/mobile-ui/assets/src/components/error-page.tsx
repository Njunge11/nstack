import { type ErrorBoundaryProps } from "expo-router"
import { ErrorState } from "./states"

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <ErrorState message="This screen stopped. Your data is safe." onRetry={retry} />
}
