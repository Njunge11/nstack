import { gates } from "./gates.mjs";
import { jigPlugin } from "./next.mjs";

/**
 * The oxlint config of a package with its code in `src/`: the nstack lint gates
 * over that folder. A warning fails the run (`denyWarnings`).
 * `primitives` is `base-ui`, or `radix` for a repo that has not migrated yet.
 *
 * @param {{ primitives?: "base-ui" | "radix" }} [options]
 */
export function packageConfig({ primitives = "base-ui" } = {}) {
  return {
    plugins: ["typescript", "react", "import", "jsx-a11y"],
    jsPlugins: [jigPlugin],
    categories: { correctness: "off" },
    options: { denyWarnings: true },
    ignorePatterns: ["dist/**", "coverage/**"],
    overrides: gates(["src"], { primitives }),
  };
}

export default packageConfig();
