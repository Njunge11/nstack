/** The first middleware of every procedure: one span for each call, one report for each unexpected failure. */
import type { Span } from "@opentelemetry/api";
import type { TRPCError } from "@trpc/server";
import { failSpan, reportError, withSpan } from "{{SCOPE}}/telemetry";

/** What `next()` answers. It never throws, so no try/catch wraps it. */
type Answer = { ok: true } | { ok: false; error: TRPCError };

type Call<R extends Answer> = { ctx: { requestId: string }; path: string; type: string; next: () => Promise<R> };

/**
 * `init.ts`: `export const baseProcedure = t.procedure.use(spanAndReport);`
 * It sees each call on both paths, the HTTP route handler and the prefetch of a Server Component, so the route
 * handler sets no `onError`: that would report the same error a second time.
 */
export async function spanAndReport<R extends Answer>(call: Call<R>): Promise<R> {
  async function runProcedure(span: Span) {
    const result = await call.next();
    // An expected failure (NOT_FOUND, FORBIDDEN, CONFLICT, BAD_REQUEST) is an answer, not an error:
    // its span stays unset, and nothing is reported (OpenTelemetry, "Recording errors").
    if (!result.ok && result.error.code === "INTERNAL_SERVER_ERROR") {
      const error = result.error.cause ?? result.error; // tRPC keeps the thrown error as the cause
      failSpan(span, error);
      reportError(error, { requestId: call.ctx.requestId, path: call.path });
    }
    return result;
  }

  const attributes = { "trpc.path": call.path, "trpc.type": call.type, "app.request_id": call.ctx.requestId };
  return withSpan(`trpc ${call.path}`, runProcedure, attributes);
}
