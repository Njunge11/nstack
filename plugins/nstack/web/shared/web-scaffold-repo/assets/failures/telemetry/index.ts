/**
 * The one place that knows the observability provider: an error goes to it from here, a span through OpenTelemetry.
 * Today an error prints to the log. To add a provider (Sentry, Datadog, Honeycomb), change only this file and the
 * instrumentation files of each app.
 */
import { type Attributes, type Span, SpanStatusCode, trace } from "@opentelemetry/api";

export type ErrorContext = Record<string, string | number | undefined>;

/** Sends an error that nobody expected to the provider. */
export function reportError(error: unknown, context: ErrorContext = {}): void {
  console.error("[error]", context, error);
}

/** Marks a span failed by the error that ended it (OpenTelemetry, "Recording errors"). */
export function failSpan(span: Span, error: unknown): void {
  span.recordException(error instanceof Error ? error : String(error));
  span.setStatus({ code: SpanStatusCode.ERROR });
}

/**
 * Runs one step in its own span, under the span of the request. With no OpenTelemetry SDK, the span does nothing.
 * A throw marks the span failed and goes on up: a service returns each failure it expects, so a throw is unexpected.
 */
export function withSpan<T>(name: string, run: (span: Span) => Promise<T>, attributes?: Attributes): Promise<T> {
  return trace.getTracer("app").startActiveSpan(name, { attributes }, async (span) => {
    try {
      return await run(span);
    } catch (error) {
      failSpan(span, error);
      throw error;
    } finally {
      span.end();
    }
  });
}
