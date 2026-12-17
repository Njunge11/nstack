import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";

import type { Env } from "./db";

// An error a service expects. It names the problem; it knows nothing of HTTP but its status.
/** @public A feature throws it for each answer it expects: `new AppError(409, "conflict", "Name taken")`. */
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

// One field that breaks its Zod rules: where it is, and what is wrong.
export type Issue = { path: PropertyKey[]; message: string };

// Input that breaks its Zod rules. RFC 9457's own example lists each field in `errors`,
// with a `detail` and a JSON `pointer`.
export class InvalidInput extends Error {
  constructor(readonly issues: Issue[]) {
    super("Check the highlighted fields");
  }
}

// Exception translation: every error leaves the API as one RFC 9457 problem.
export function onError(err: Error, c: Context<Env>) {
  if (err instanceof AppError) {
    return problem(c, err.status, {
      type: `/problems/${err.type}`,
      title: err.message,
      detail: err.detail,
    });
  }
  if (err instanceof InvalidInput) {
    return problem(c, 422, {
      type: "/problems/invalid-input",
      title: err.message,
      errors: err.issues.map((issue) => ({
        detail: issue.message,
        pointer: `#/${issue.path.map(String).join("/")}`,
      })),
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
  body: {
    type?: string;
    title: string;
    detail?: string;
    errors?: { detail: string; pointer: string }[];
  },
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
