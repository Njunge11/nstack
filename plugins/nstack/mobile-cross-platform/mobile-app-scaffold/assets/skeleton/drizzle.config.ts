import { existsSync } from "node:fs";

import { defineConfig } from "drizzle-kit";

// The Worker reads .env.local by itself; drizzle-kit does not.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/features/*/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
