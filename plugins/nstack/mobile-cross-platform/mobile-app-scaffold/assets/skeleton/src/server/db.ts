import { drizzle } from "drizzle-orm/node-postgres";
import type { PgAsyncDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { createMiddleware } from "hono/factory";
import type { RequestIdVariables } from "hono/request-id";
import { Client } from "pg";

// Postgres in the Worker, and PGlite in the tests.
export type Db = PgAsyncDatabase<PgQueryResultHKT>;

export type Env = {
  Bindings: { DATABASE_URL: string };
  Variables: { db: Db } & RequestIdVariables;
};

// A Worker cannot keep a socket between requests: one client per request, closed after the response.
export const withDb = createMiddleware<Env>(async (c, next) => {
  const client = new Client({ connectionString: c.env.DATABASE_URL });
  const tracing = (c.executionCtx as { tracing?: Tracing }).tracing;
  traceQueries(client, tracing);
  await (tracing
    ? tracing.enterSpan("pg.connect", () => client.connect())
    : client.connect());
  c.set("db", drizzle({ client }));
  try {
    await next();
  } finally {
    c.executionCtx.waitUntil(client.end());
  }
});

// Workers tracing (ctx.tracing) records fetch calls, not TCP sockets: the connection and each
// query get a span, named as @opentelemetry/instrumentation-pg names them.
type Tracing = {
  enterSpan<T>(
    name: string,
    fn: (span: { setAttribute(key: string, value: string): void }) => T,
  ): T;
};

function traceQueries(client: Client, tracing: Tracing | undefined) {
  if (!tracing) return;
  const query = client.query.bind(client) as (...args: unknown[]) => unknown;
  client.query = ((...args: unknown[]) =>
    tracing.enterSpan("pg.query", (span) => {
      span.setAttribute("db.system.name", "postgresql");
      const [first] = args;
      const text =
        typeof first === "string" ? first : (first as { text?: string }).text;
      if (text) span.setAttribute("db.query.text", text);
      return query(...args);
    })) as typeof client.query;
}
