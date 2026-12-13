import { gates } from "./gates.mjs";
import { jigPlugin } from "./next.mjs";

/**
 * The oxlint config of a package with its code in `src/`: the nstack lint gates
 * over that folder. A warning fails the run (`denyWarnings`).
 * `primitives` is `base-ui`, or `radix` for a repo that has not migrated yet.
 * `providerHome` is true for the telemetry package only: the one package that
 * names the observability provider.
 *
 * @param {{ primitives?: "base-ui" | "radix", providerHome?: boolean }} [options]
 */
export function packageConfig({ primitives = "base-ui", providerHome = false } = {}) {
  return {
    plugins: ["typescript", "react", "import", "jsx-a11y"],
    jsPlugins: [jigPlugin],
    categories: { correctness: "off" },
    options: { denyWarnings: true },
    ignorePatterns: ["dist/**", "coverage/**"],
    overrides: gates(["src"], { primitives, providerHome }),
  };
}

export default packageConfig();
