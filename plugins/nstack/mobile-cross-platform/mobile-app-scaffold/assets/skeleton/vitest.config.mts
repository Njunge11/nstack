import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { globalSetup: ["./src/server/test-db-setup.ts"] },
});
