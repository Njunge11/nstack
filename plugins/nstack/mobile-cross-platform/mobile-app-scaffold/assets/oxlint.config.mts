import { defineConfig } from "oxlint";

import mobile from "@njungching/oxlint-config/mobile";

// typeAware is read only from the root config: it runs the rules that need types (oxlint-tsgolint).
export default defineConfig({
  extends: [mobile],
  options: { typeAware: true },
});
