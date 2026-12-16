import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";

import type { Env } from "./db";

// An error a service expects. It names the problem; it knows nothing of HTTP but its status.
export class AppError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly type: string,
    title: string,
    readonly detail?: string,
  ) {
    super(title);
  }
}

export const notFound = (title: string, detail?: string) =>
  new AppError(404, "not-found", title, detail);

// Exception translation: every error leaves the API as one RFC 9457 problem.
export function onError(err: Error, c: Context<Env>) {
  if (err instanceof AppError) {
    return problem(c, err.status, {
      type: `/problems/${err.type}`,
      title: err.message,
      detail: err.detail,
    });
  }
  if (err instanceof HTTPException) {
    return problem(c, err.status, { title: err.message || "Bad request" });
  }
  // Exception shielding: the client gets no detail; the log keeps it, under the request id.
  console.error({
    requestId: c.get("requestId"),
    error: err.message,
    stack: err.stack,
  });
  return problem(c, 500, { title: "Internal error" });
}

function problem(
  c: Context<Env>,
  status: ContentfulStatusCode,
  body: { type?: string; title: string; detail?: string },
) {
  return c.body(
    JSON.stringify({
      ...body,
      status,
      instance: c.req.path,
      requestId: c.get("requestId"),
    }),
    status,
    { "Content-Type": "application/problem+json" },
  );
}
