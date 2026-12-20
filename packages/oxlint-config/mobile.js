// The rules of an Expo app with a Hono backend on Cloudflare Workers, built to the
// mobile-app-builder skill: one folder for each feature in src/features/<feature>/.
import { defineConfig } from "oxlint"

// An import of another feature's file of this kind, by alias or by a relative path.
const otherFeature = (kinds) => `(^@/features/[^/]+|^\\.\\./[^/]+)/(${kinds})$`

// The imports no file makes: an old or slow API, or one that the React Compiler replaces.
const BANNED = [
  {
    name: "react-native",
    importNames: ["Animated", "LayoutAnimation"],
    message: "Animate with react-native-reanimated: a CSS transition, entering/exiting, or useAnimatedStyle.",
  },
  {
    name: "react-native",
    importNames: ["KeyboardAvoidingView"],
    message: "Put the form in KeyboardAwareScrollView from react-native-keyboard-controller.",
  },
  {
    name: "react",
    importNames: ["useMemo", "useCallback", "memo"],
    message: "The React Compiler memoizes: compute the value in render.",
  },
  {
    name: "react",
    importNames: ["useEffect", "useLayoutEffect", "useInsertionEffect"],
    message: "No Effects: do the work in the event handler, in render, or with a key (react.dev, \"You Might Not Need an Effect\").",
  },
  { name: "expo-router/js-stack", message: "Use Stack from expo-router: the native stack keeps the native transitions." },
  {
    name: "expo-router",
    importNames: ["useGlobalSearchParams"],
    message: "Read params with useLocalSearchParams: useGlobalSearchParams re-renders on each route change.",
  },
  {
    name: "react-native-gesture-handler",
    importNames: ["Gesture"],
    message: "Use the Gesture Handler 3 hooks (usePanGesture, useTapGesture), not the Gesture builder.",
  },
  {
    name: "react-native-gesture-handler",
    importNames: ["BaseButton", "RectButton", "BorderlessButton"],
    message: "These buttons are deprecated in Gesture Handler 3: use Pressable with a role.",
  },
  { name: "agents/ai-react", message: "Import useAgentChat from @cloudflare/ai-chat/react." },
  { name: "agents/ai-chat-agent", message: "Import AIChatAgent from @cloudflare/ai-chat." },
]

// One rule for each import that a file of this kind may not make. A type import always passes.
// An override replaces the options of the rule, so each one repeats BANNED.
const forbid = (...patterns) => [
  "error",
  {
    paths: BANNED,
    patterns: patterns.map(([regex, message]) => ({ regex, message, allowTypeImports: true })),
  },
]

const database = ["^(drizzle-orm(/|$)|@/server/db$)", "Only a repo uses the database."]

export default defineConfig({
  // oxlint's own plugins: naming them replaces the default list, so the defaults are listed too.
  plugins: ["typescript", "unicorn", "oxc", "react"],
  // The nstack rules that oxlint has no built-in rule for (plugin.js).
  // SonarSource's plugin gives cognitive complexity, which oxlint has no built-in rule for.
  // TanStack Query, React Native, Drizzle and regexp give the rules of their own APIs.
  jsPlugins: [
    "@njungching/oxlint-config/plugin",
    "eslint-plugin-sonarjs",
    "@tanstack/eslint-plugin-query",
    "eslint-plugin-react-native",
    "eslint-plugin-drizzle",
    "eslint-plugin-regexp",
  ],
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
    // A call that its package deprecates (prefetchQuery, ensureQueryData, toUIMessageStreamResponse,
    // stepCountIs), and a switch on a union with no branch for a member (each tool part state).
    "typescript/no-deprecated": "error",
    "typescript/switch-exhaustiveness-check": "error",

    // The React Compiler is on: no Effect for derived state, and only code that it can memoize.
    "react/set-state-in-effect": "error",
    "react/no-deriving-state-in-effects": "error",
    "react/set-state-in-render": "error",
    "react/refs": "error",
    "react/purity": "error",
    "react/immutability": "error",
    "react/static-components": "error",
    "react/exhaustive-deps": "error",
    "react/use-memo": "error",
    "react/preserve-manual-memoization": "error",

    // A string method, not a regex, for a simple test.
    "unicorn/prefer-string-starts-ends-with": "error",
    "unicorn/prefer-includes": "error",
    "unicorn/prefer-string-replace-all": "error",
    "unicorn/prefer-regexp-test": "error",
    // A regex that can take exponential time on some input hangs the thread.
    "regexp/no-super-linear-backtracking": "error",

    "no-restricted-imports": ["error", { paths: BANNED }],

    // Query keys hold every variable, one stable client, query options from queryOptions.
    "@tanstack/query/exhaustive-deps": "error",
    "@tanstack/query/stable-query-client": "error",
    "@tanstack/query/no-rest-destructuring": "error",
    "@tanstack/query/no-unstable-deps": "error",
    "@tanstack/query/infinite-query-property-order": "error",
    "@tanstack/query/mutation-property-order": "error",
    "@tanstack/query/prefer-query-options": "error",

    // Styles go in StyleSheet.create, with colors from src/theme.ts, and each one is used.
    "react-native/no-inline-styles": "error",
    "react-native/no-color-literals": "error",
    "react-native/no-unused-styles": "error",

    // The nstack rules of the app code: writes, lists, buttons, animation and navigation.
    "nstack/returned-invalidation": "error",
    "nstack/cancel-before-optimistic": "error",
    "nstack/guarded-load-more": "error",
    "nstack/flashlist-props": "error",
    "nstack/no-double-submit": "error",
    "nstack/pressable-role": "error",
    "nstack/animate-transforms": "error",
    "nstack/no-shared-value-in-render": "error",
    "nstack/static-animation-builder": "error",
    "nstack/sheet-options": "error",
    // The nstack rules of the input and the queries.
    "nstack/no-format-regex": "error",
    "nstack/no-raw-sql-input": "error",
    // The nstack rules of the chat agent.
    "nstack/checked-agent": "error",
    "nstack/stop-when": "error",
    "nstack/pruned-history": "error",
    "nstack/agent-host": "error",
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
      // Each color, size, radius and font of a style comes from src/theme.ts.
      files: ["src/app/**", "src/components/**", "src/features/*/screens/**", "src/features/*/components/**"],
      rules: { "nstack/theme-values": "error" },
    },
    {
      // One query for many rows, never one per row: no await in a loop, no query in a .map.
      files: ["src/features/*/routes.ts", "src/features/*/service.ts", "src/features/*/repo.ts"],
      rules: { "no-await-in-loop": "error" },
    },
    {
      // Writes that belong together run in one transaction, in the service.
      files: ["src/features/*/service.ts"],
      rules: { "nstack/transaction-writes": "error" },
    },
    {
      // Inside a transaction only tx is used, and no query runs once per row.
      files: ["src/features/*/service.ts", "src/features/*/repo.ts"],
      rules: {
        "nstack/no-db-in-transaction": "error",
        "nstack/no-query-per-row": "error",
      },
    },
    {
      // Pages go by cursor, and each update and delete has its .where.
      files: ["src/features/*/repo.ts"],
      rules: {
        "nstack/no-offset": "error",
        "drizzle/enforce-update-with-where": ["error", { drizzleObjectName: ["db", "tx"] }],
        "drizzle/enforce-delete-with-where": ["error", { drizzleObjectName: ["db", "tx"] }],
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
    {
      // `bun run icons` writes these files from the SVGs of the design system (svgr): each imports
      // all of react, and keeps the attributes of its SVG. No one writes them by hand.
      files: ["src/components/icons/**"],
      rules: {
        "no-restricted-imports": "off",
        "typescript/no-deprecated": "off",
      },
    },
  ],
})
