const { defineConfig } = require("eslint/config")
const expoConfig = require("eslint-config-expo/flat")

const worker = { regex: "/(server|db)/|\\.(routes|service|repo|tools|prompt)$", allowTypeImports: true, message: "UI code imports Worker code only with `import type`." }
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
module.exports = defineConfig([
  expoConfig,
  { ignores: ["dist/*"] },
  { files: uiFiles, rules: { "@typescript-eslint/no-restricted-imports": ["error", { paths, patterns: [worker, client] }], "no-restricted-syntax": ["error", cache, query] } },
  { files: screenFiles, rules: { "no-restricted-syntax": ["error", cache, query, color] } },
  { files: ["src/**/*.queries.ts"], rules: { "@typescript-eslint/no-restricted-imports": ["error", { paths, patterns: [worker] }], "no-restricted-syntax": ["error", cache, color] } },
  { files: ["src/api/query-client.ts"], rules: { "no-restricted-syntax": "off" } }
])
