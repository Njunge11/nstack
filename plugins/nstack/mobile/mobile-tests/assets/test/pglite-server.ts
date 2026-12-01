import { PGlite } from "@electric-sql/pglite"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"

// The test database: a PGlite server with each migration of `drizzle/`.
// Vitest starts it before the tests and stops it after them.
export default async function setup() {
  const url = new URL(process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE as string)
  const db = await PGlite.create()
  await migrate(drizzle({ client: db }), { migrationsFolder: "./drizzle" })
  const server = new PGLiteSocketServer({ db, port: Number(url.port), host: url.hostname, maxConnections: 10 })
  await server.start()
  return async () => {
    await server.stop()
    await db.close()
  }
}
