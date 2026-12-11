import type { OxlintConfig } from "oxlint";

/** The path of the nstack rules as an oxlint JS plugin. */
export declare const jigPlugin: string;

/** The oxlint config of a Next.js app; `radix` for a repo that has not migrated to Base UI. */
export declare function nextConfig(options?: { primitives?: "base-ui" | "radix" }): OxlintConfig;

/** The oxlint config of a Next.js app on Base UI. */
declare const config: OxlintConfig;
export default config;
