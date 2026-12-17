// The rules of an Expo app with a Hono backend on Cloudflare Workers, built to the
// mobile-app-builder skill: one folder for each feature in src/features/<feature>/.
import { defineConfig } from "oxlint"

// An import of another feature's file of this kind, by alias or by a relative path.
const otherFeature = (kinds) => `(^@/features/[^/]+|^\\.\\./[^/]+)/(${kinds})$`

// One rule for each import that a file of this kind may not make. A type import always passes.
const forbid = (...patterns) => [
  "error",
  { patterns: patterns.map(([regex, message]) => ({ regex, message, allowTypeImports: true })) },
]

const database = ["^(drizzle-orm(/|$)|@/server/db$)", "Only a repo uses the database."]

export default defineConfig({
  // oxlint's own plugins: naming them replaces the default list, so the defaults are listed too.
  plugins: ["typescript", "unicorn", "oxc", "react"],
  // The nstack rules that oxlint has no built-in rule for (plugin.js).
  // SonarSource's plugin gives cognitive complexity, which oxlint has no built-in rule for.
  jsPlugins: ["@njungching/oxlint-config/plugin", "eslint-plugin-sonarjs"],
  // A bug that oxlint is sure of fails the lint; a warning would let the work go on.
  categories: { correctness: "error" },
  rules: {
    // A hook inside a condition, a loop or a callback: not in the correctness group, so it is named.
    "react/rules-of-hooks": "error",
    // McCabe's limit of 10 paths through a function (NIST SP 500-235).
    complexity: ["error", 10],
    // SonarSource's default limit of 15 for how hard a function is to read.
    "sonarjs/cognitive-complexity": ["error", 15],
    // A promise that no one awaits loses its error: it never reaches onError or the screen.
    // These need type-aware linting: options.typeAware in the app's root config, and oxlint-tsgolint.
    "typescript/no-floating-promises": "error",
    "typescript/no-misused-promises": "error",
  },
  overrides: [
    {
      // The app code: it runs on the phone, so it takes only types from the server code.
      files: [
        "src/app/**",
        "src/components/**",
        "src/lib/**",
        "src/features/*/screens/**",
        "src/features/*/components/**",
        "src/features/*/data.ts",
        "src/features/*/input.ts",
      ],
      rules: {
        "no-restricted-imports": forbid([
          "(^@/server(/|$)|/(routes|service|repo|schema)$)",
          "The app code takes only types from the server code: use `import type`.",
        ]),
      },
    },
    {
      files: ["src/features/*/routes.ts"],
      rules: {
        "no-restricted-imports": forbid(
          database,
          ["(^|/)(repo|schema)$", "A route calls its service, never a repo."],
          [otherFeature("routes"), "A route does not import the routes of another feature."],
        ),
      },
    },
    {
      // One source of truth: data types come from schema.ts and input.ts, and are derived here.
      files: [
        "src/features/*/routes.ts",
        "src/features/*/service.ts",
        "src/features/*/repo.ts",
        "src/features/*/data.ts",
      ],
      rules: { "nstack/derived-types": "error" },
    },
    {
      // A route reads its input only from zValidator(..., rejectInvalid), and never catches: onError answers.
      files: ["src/features/*/routes.ts"],
      rules: { "nstack/validated-input": "error", "nstack/no-catch": "error" },
    },
    {
      // Every answer goes through call(...), so an error answer always becomes a ProblemError.
      files: ["src/features/*/data.ts"],
      rules: { "nstack/checked-response": "error" },
    },
    {
      // Each service and repo function is a span: its time, input, output and error.
      files: ["src/features/*/service.ts", "src/features/*/repo.ts"],
      rules: { "nstack/traced-exports": "error" },
    },
    {
      // Feature code is plain named functions: none builds and returns other functions.
      files: [
        "src/features/*/routes.ts",
        "src/features/*/service.ts",
        "src/features/*/repo.ts",
        "src/features/*/data.ts",
        "src/features/*/input.ts",
      ],
      rules: { "nstack/no-function-factories": "error" },
    },
    {
      files: ["src/features/*/service.ts"],
      rules: {
        "no-restricted-imports": forbid(
          database,
          ["(^|/)schema$", "Only a repo uses the tables."],
          ["(^|/)routes$", "A service does not import a route."],
          [otherFeature("repo"), "A service calls the service of another feature, never its repo."],
        ),
      },
    },
    {
      files: ["src/features/*/repo.ts"],
      rules: {
        "no-restricted-imports": forbid(
          ["(^|/)(service|routes)$", "A repo does not call a service or a route."],
          [otherFeature("repo|schema"), "A repo uses only the tables of its own feature."],
        ),
      },
    },
    {
      // A table may reference a table of another feature (a foreign key).
      files: ["src/features/*/schema.ts"],
      rules: {
        "no-restricted-imports": forbid([
          "(^|/)(repo|service|routes)$",
          "A schema holds only tables.",
        ]),
      },
    },
  ],
})
