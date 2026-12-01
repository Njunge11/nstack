import { cloudflareTest } from "@cloudflare/vitest-plugin"
import { defineConfig } from "vitest/config"

// The database binding of the Worker connects to the PGlite server of `test/pglite-server.ts`.
process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE ??= "postgres://postgres:postgres@127.0.0.1:5433/postgres"

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      // No binding connects to the network: no test sends a request to a system outside the test machine.
      remoteBindings: false,
      miniflare: { bindings: { BETTER_AUTH_SECRET: "a-secret-for-the-tests-only-0123456789" } }
    })
  ],
  test: {
    globalSetup: ["./test/pglite-server.ts"],
    include: ["src/**/*.routes.test.ts"],
    // A project that has flows and no backend test passes `bunx vitest run`.
    passWithNoTests: true
  }
})
