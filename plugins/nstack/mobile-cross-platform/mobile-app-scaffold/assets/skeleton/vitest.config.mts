import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // Node has no Workers runtime: the tests trace into an in-memory fake.
    alias: {
      "cloudflare:workers": fileURLToPath(
        new URL("./src/server/test-tracing.ts", import.meta.url),
      ),
    },
  },
  test: { globalSetup: ["./src/server/test-db-setup.ts"] },
});
