import { readFile } from "node:fs/promises";

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { Hono } from "hono";
import { requestId } from "hono/request-id";
import { afterAll, inject } from "vitest";

import type { Env } from "./db";
import { onError } from "./errors";
import { relations } from "./relations";

// One PGlite for each test file, from the migrated database of test-db-setup.ts.
let opened: Promise<PGlite> | undefined;

async function open() {
  const loadDataDir = new Blob([await readFile(inject("migratedDb"))]);
  return PGlite.create({ loadDataDir });
}

// Each test starts with the rows of the migrations only: no test sees the rows of another.
async function testDb() {
  const first = !opened;
  opened ??= open();
  const client = await opened;
  if (!first) await client.exec(inject("resetSql"));
  return drizzle({ client, relations });
}

afterAll(async () => (await opened)?.close());

// An app with the routes of one feature on a test database, as the Worker mounts them.
export async function testApp() {
  const db = await testDb();
  const app = new Hono<Env>().use(requestId()).use(async (c, next) => {
    c.set("db", db);
    await next();
  });
  app.onError(onError);
  return { app, db };
}
