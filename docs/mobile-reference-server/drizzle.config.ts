import { defineConfig } from "drizzle-kit"

// `pnpm db:generate` writes a migration from the schema. `pnpm db:migrate`
// applies each migration to the database of DATABASE_URL.
export default defineConfig({
  out: "./drizzle",
  schema: "./src/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" }
})
