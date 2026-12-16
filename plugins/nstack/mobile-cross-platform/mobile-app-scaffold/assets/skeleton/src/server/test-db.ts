import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { Hono } from "hono";

import type { Env } from "./db";

// A new in-memory Postgres (PGlite) with every migration of drizzle/.
export async function testDb() {
  const db = drizzle();
  await migrate(db, { migrationsFolder: "drizzle" });
  return db;
}

// An app with the routes of one feature on a test database, as the Worker mounts them.
export async function testApp() {
  const db = await testDb();
  const app = new Hono<Env>().use(async (c, next) => {
    c.set("db", db);
    await next();
  });
  return { app, db };
}
