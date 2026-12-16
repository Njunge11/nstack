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
