import { readFile } from "node:fs/promises";

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { Hono } from "hono";
import { requestId } from "hono/request-id";
import { inject, onTestFinished } from "vitest";

import type { Env } from "./db";
import { onError } from "./errors";
import { relations } from "./relations";

// The migrated database of test-db-setup.ts, read once per test file.
let migrated: Promise<Blob> | undefined;

// A new PGlite for each test, loaded with every migration: no test sees the rows of another.
async function testDb() {
  migrated ??= readFile(inject("migratedDb")).then(
    (bytes) => new Blob([bytes]),
  );
  const client = await PGlite.create({ loadDataDir: await migrated });
  onTestFinished(() => client.close());
  return drizzle({ client, relations });
}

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
