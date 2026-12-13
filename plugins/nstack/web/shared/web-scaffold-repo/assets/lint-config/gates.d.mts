import type { OxlintConfig } from "oxlint";

/**
 * The nstack lint gates as oxlint overrides, for the top-level folders given.
 * `pages`: globs of the route files that need loading.tsx and error.tsx.
 * `primitives`: the one primitive library. `providerHome`: true for the
 * telemetry package, the one package that names the observability provider.
 */
export declare function gates(
  trees: string[],
  options?: {
    pages?: string[];
    primitives?: "base-ui" | "radix";
    providerHome?: boolean;
  },
): NonNullable<OxlintConfig["overrides"]>;
