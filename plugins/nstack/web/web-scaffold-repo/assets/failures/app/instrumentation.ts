import { registerOTel } from "@vercel/otel";
import type { Instrumentation } from "next";
import { reportError } from "{{SCOPE}}/telemetry";

// Next.js calls register once for each server instance, before the code of the app runs.
export function register() {
  // Starts OpenTelemetry: the spans of Next.js (each request, render, route handler, fetch), of each tRPC
  // procedure and of withSpan go to the exporter that the environment sets (OTEL_EXPORTER_OTLP_ENDPOINT, or the
  // tracing integration of Vercel).
  registerOTel({ serviceName: "{{APP}}" });
}

// Each error of a Server Component, a Route Handler, a Server Action or the Proxy (Next.js, "onRequestError").
// A failed tRPC procedure does not come here: the tRPC route handler answers it, and the base middleware reported it.
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  // The digest is the reference that the error page shows (describeFailure), so a person finds this report by it.
  const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : undefined;
  reportError(error, { path: request.path, route: context.routePath, kind: context.routeType, digest });
};
