import type { OxlintConfig } from "oxlint";

/**
 * The oxlint config of a package with its code in `src/`; `radix` for a repo that has not migrated to Base UI.
 * `providerHome`: true for the telemetry package, the one package that names the observability provider.
 */
export declare function packageConfig(options?: {
  primitives?: "base-ui" | "radix";
  providerHome?: boolean;
}): OxlintConfig;

/** The oxlint config of a package on Base UI. */
declare const config: OxlintConfig;
export default config;
