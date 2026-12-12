/**
 * The one place that sends an error to a provider. Today it prints the error to the log.
 * To add a provider (Sentry, Datadog, Honeycomb), change only this file and the instrumentation files of each app.
 */
export type ErrorContext = Record<string, string | number | undefined>;

export function reportError(error: unknown, context: ErrorContext = {}): void {
  console.error("[error]", context, error);
}
