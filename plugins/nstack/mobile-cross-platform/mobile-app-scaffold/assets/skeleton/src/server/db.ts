import { drizzle } from "drizzle-orm/node-postgres";
import type { PgAsyncDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { createMiddleware } from "hono/factory";
import { Client } from "pg";

// Postgres in the Worker, and PGlite in the tests.
export type Db = PgAsyncDatabase<PgQueryResultHKT>;

export type Env = {
  Bindings: { DATABASE_URL: string };
  Variables: { db: Db };
};

// A Worker cannot keep a socket between requests: one client per request, closed after the response.
export const withDb = createMiddleware<Env>(async (c, next) => {
  const client = new Client({ connectionString: c.env.DATABASE_URL });
  await client.connect();
  c.set("db", drizzle({ client }));
  try {
    await next();
  } finally {
    c.executionCtx.waitUntil(client.end());
  }
});
