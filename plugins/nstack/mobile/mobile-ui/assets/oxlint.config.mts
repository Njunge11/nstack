import { existsSync } from "node:fs"

import { defineConfig } from "oxlint"

// The rules of the other mobile skills. Each file that the project has adds its part: its plugins,
// its ignored paths and its list of overrides. The order is fixed: a later part is above an earlier part.
const parts = []
for (const name of ["worker", "agent", "tests"]) {
  const file = new URL(`./oxlint.${name}.mjs`, import.meta.url)
  if (existsSync(file)) parts.push((await import(file.href)).config)
}

// The rules of an Expo app (`eslint-config-expo`), as the oxlint migration tool (`@oxlint/migrate`) maps them.
const expoRules = {
  "import/namespace": "error",
  "import/no-named-as-default": "warn",
  "import/no-duplicates": "warn",
  "eqeqeq": [
    "warn",
    "smart"
  ],
  "no-dupe-class-members": "error",
  "no-dupe-keys": "error",
  "no-duplicate-case": "error",
  "no-empty-character-class": "warn",
  "no-empty-pattern": "warn",
  "no-extend-native": "warn",
  "no-extra-bind": "warn",
  "no-redeclare": "warn",
  "no-unreachable": "warn",
  "no-unsafe-negation": "warn",
  "no-unused-expressions": [
    "warn",
    {
      "allowShortCircuit": true,
      "enforceForJSX": true
    }
  ],
  "no-unused-labels": "warn",
  "no-unused-vars": [
    "warn",
    {
      "vars": "all",
      "args": "none",
      "ignoreRestSiblings": true,
      "caughtErrors": "all",
      "caughtErrorsIgnorePattern": "^_"
    }
  ],
  "no-with": "warn",
  "unicode-bom": [
    "warn",
    "never"
  ],
  "use-isnan": "error",
  "valid-typeof": "error",
  "import/first": "warn",
  "no-var": "error",
  "react/display-name": "error",
  "react/jsx-key": "error",
  "react/jsx-no-comment-textnodes": "error",
  "react/jsx-no-duplicate-props": "error",
  "react/jsx-no-undef": "error",
  "react/no-children-prop": "error",
  "react/no-danger-with-children": "error",
  "react/no-direct-mutation-state": "error",
  "react/no-find-dom-node": "error",
  "react/no-is-mounted": "error",
  "react/no-render-return-value": "error",
  "react/no-string-refs": "error",
  "react/no-unescaped-entities": "error",
  "react/no-unknown-property": "warn",
  "react/no-this-in-sfc": "warn",
  "expo/use-dom-exports": [
    "error"
  ],
  "expo/no-env-var-destructuring": [
    "error"
  ],
  "expo/no-dynamic-env-var": [
    "error"
  ],
  "react/rules-of-hooks": "error",
  "react/exhaustive-deps": "warn",
  "react/static-components": "error",
  "react/use-memo": "error",
  "react/preserve-manual-memoization": "error",
  "react/incompatible-library": "warn",
  "react/immutability": "error",
  "react/globals": "error",
  "react/refs": "error",
  "react/set-state-in-effect": "error",
  "react/error-boundaries": "error",
  "react/purity": "error",
  "react/set-state-in-render": "error",
  "react/unsupported-syntax": "warn"
}

// The rules of `eslint-config-expo` for a TypeScript file.
const typescriptRules = {
  "no-unused-vars": [
    "warn",
    {
      "vars": "all",
      "args": "none",
      "ignoreRestSiblings": true,
      "caughtErrors": "all"
    }
  ],
  "no-useless-constructor": "warn",
  "typescript/no-empty-object-type": "warn",
  "typescript/no-wrapper-object-types": "warn",
  "typescript/consistent-type-assertions": [
    "warn",
    {
      "assertionStyle": "as",
      "objectLiteralTypeAssertions": "allow"
    }
  ],
  "typescript/no-extra-non-null-assertion": "warn",
  "typescript/no-require-imports": [
    "warn",
    {
      "allow": [
        "\\.(aac|aiff|avif|bmp|caf|db|gif|heic|html|jpeg|jpg|json|m4a|m4v|mov|mp3|mp4|mpeg|mpg|otf|pdf|png|psd|svg|ttf|wav|webm|webp|xml|yaml|yml|zip)$"
      ]
    }
  ]
}

const workerCode = { regex: "/(server|db)/|\\.(routes|service|repo|tools|prompt)$", allowTypeImports: true, message: "UI code imports Worker code only with `import type`." }
const client = { group: ["@/api/client"], message: "Only a queries file imports the typed client." }
const paths = [
  { name: "react-native", importNames: ["ActivityIndicator"], message: "The first load shows a skeleton, never a spinner." },
  { name: "@ai-sdk/react", importNames: ["useChat"], message: "The chat screen connects with `useAgentChat`." },
  ...["zod", "valibot", "yup", "arktype"].map((name) => ({ name, message: "The one schema library is Effect Schema." }))
]
const cache = { selector: "ObjectExpression > Property[key.name=/^(staleTime|gcTime|retry|networkMode)$/]", message: "The cache defaults are set one time, in `src/api/query-client.ts`." }
const query = { selector: "ObjectExpression > Property[key.name=/^(queryKey|queryFn|mutationFn)$/]", message: "A query and a write are written in a queries file." }
const color = { selector: "Literal[value=/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i]", message: "A color is a token of `src/theme.ts`." }
const screenFiles = ["src/chat/ui/**", "src/features/*/ui/**"]
const uiFiles = ["src/{app,api,components}/**", ...screenFiles]

// The lint of the app and of the Worker. One finding fails the run: a warning too (`denyWarnings`).
export default defineConfig({
  plugins: ["import", "react", "typescript"],
  jsPlugins: [...new Set(["eslint-plugin-expo", "./oxlint.syntax.mjs", ...parts.flatMap((part) => part.jsPlugins ?? [])])],
  categories: { correctness: "off" },
  env: { builtin: true, es2022: true },
  options: { denyWarnings: true },
  ignorePatterns: ["dist/*", ...parts.flatMap((part) => part.ignorePatterns ?? [])],
  rules: expoRules,
  overrides: [
    { files: ["**/*.ts", "**/*.tsx", "**/*.d.ts"], rules: typescriptRules },
    { files: uiFiles, rules: { "no-restricted-imports": ["error", { paths, patterns: [workerCode, client] }], "syntax/restricted": ["error", cache, query] } },
    { files: screenFiles, rules: { "syntax/restricted": ["error", cache, query, color] } },
    { files: ["src/**/*.queries.ts"], rules: { "no-restricted-imports": ["error", { paths, patterns: [workerCode] }], "syntax/restricted": ["error", cache, color] } },
    { files: ["src/api/query-client.ts"], rules: { "syntax/restricted": "off" } },
    ...parts.flatMap((part) => part.overrides)
  ]
})
