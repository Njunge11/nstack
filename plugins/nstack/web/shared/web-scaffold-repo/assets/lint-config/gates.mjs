/**
 * The nstack lint gates as oxlint overrides. A rule that lint checks is not
 * written in a skill: its message here states it.
 *
 * `gates(trees)` scopes every entry to the given top-level folders, so an app
 * passes its feature trees and a package passes `["src"]`. A later entry
 * replaces the options of a rule that an earlier entry set for the same file,
 * so each `no-restricted-imports` entry repeats the paths of the first one.
 */

const testIgnores = [
  "**/*.test.ts",
  "**/*.test.tsx",
  "**/__tests__/**",
  "**/__fixtures__/**",
];

const factoryReturnsFunctionSelector = {
  selector:
    "ReturnStatement > :matches(ArrowFunctionExpression, FunctionExpression)",
  message:
    "Only a service or a repo is a factory: a function never returns a function to bind an argument. Pass the dependency as a parameter.",
};
const factoryMethodBodySelector = {
  selector:
    'ReturnStatement > ObjectExpression > Property > :matches(ArrowFunctionExpression, FunctionExpression)[body.type="BlockStatement"]',
  message:
    "A factory defines each method as a named function in its body and returns the names ({ place, cancel }): the return statement is the whole surface, on one screen.",
};
const inlineMultilineCallbackSelector = {
  selector:
    'CallExpression[callee.name!=/^(it|test|describe|beforeEach|afterEach|beforeAll|afterAll)$/] > ArrowFunctionExpression[body.type="BlockStatement"][body.body.length>1]',
  message:
    "Pass a name, never a body: declare a function of more than one line above the call, with a name.",
};
const forcedAssertionSelectors = [
  {
    selector: 'TSAsExpression[typeAnnotation.type="TSNeverKeyword"]',
    message:
      "Never force a type: `as never` hides a type that does not fit. Type the value at its source.",
  },
  {
    selector:
      'TSAsExpression[expression.type="TSAsExpression"][expression.typeAnnotation.type=/^TS(Any|Unknown)Keyword$/]',
    message:
      "Never force a type: a double assertion (`as unknown as T`) hides a type that does not fit. Type the value at its source.",
  },
];
const backendGlobSyntaxSelectors = [
  ...forcedAssertionSelectors,
  factoryReturnsFunctionSelector,
  factoryMethodBodySelector,
  inlineMultilineCallbackSelector,
];

const trpcReactQueryPath = {
  name: "@trpc/react-query",
  message:
    "Use @trpc/tanstack-react-query, not the legacy wiring.",
};
const dbClientPath = {
  name: "{{SCOPE}}/db/client",
  message:
    "Only an entry point imports the db client, so a test can hand a layer PGlite or a fake.",
};

/** The observability provider is named in the telemetry package and instrumentation.ts only. */
const providerPatterns = [
  {
    group: [
      "@sentry/**",
      "@vercel/otel",
      "@opentelemetry/sdk-*",
      "@opentelemetry/exporter-*",
      "@opentelemetry/instrumentation*",
      "dd-trace",
      "@datadog/**",
      "newrelic",
      "@honeycombio/**",
      "@bugsnag/**",
      "rollbar",
    ],
    message:
      "Only the telemetry package and instrumentation.ts name the observability provider: report an error through reportError, so a change of provider touches those two places.",
  },
  {
    group: ["@opentelemetry/api"],
    allowTypeImports: true,
    message:
      "Start a span through withSpan of the telemetry package, never through @opentelemetry/api.",
  },
];

const mocksOwnModuleSelector = {
  selector:
    'CallExpression[callee.object.name="vi"][callee.property.name="mock"][arguments.0.value=/^([.@]|{{SCOPE}})/]',
  message:
    "A test mocks only a system outside ours (payments, email, OAuth), never our own repo or service: the test then proves the mock.",
};

const layerSyntaxSelectors = [
  {
    selector: "ClassDeclaration",
    message:
      "A service or a repo is a factory function, never a class.",
  },
  {
    selector: 'CallExpression[callee.property.name="transaction"]',
    message:
      "A service or a repo never calls .transaction() itself (trpc-backend-standards, \"Transactions\").",
  },
  {
    selector:
      'CallExpression[callee.property.name="select"][arguments.length=0]',
    message:
      "Name the columns: .select({ … }), never SELECT *.",
  },
  ...backendGlobSyntaxSelectors,
];

const repoSyntaxSelectors = [
  ...layerSyntaxSelectors,
  {
    selector:
      'CallExpression[callee.property.name="execute"][arguments.0.type="TaggedTemplateExpression"]',
    message:
      "A repo builds each statement with the Drizzle query builder: .execute(sql`…`) sends raw SQL. Where Drizzle has no builder for the statement, disable this line and name the statement.",
  },
];

/** eve hoists `execute` out of the function that holds it, so `defineTool` runs at module scope. */
const eveToolSelector = {
  selector: ':function CallExpression[callee.name="defineTool"]',
  message:
    "Call defineTool at module scope and pass a module-scope execute: eve hoists execute out of an enclosing function, and the compiled tool throws ReferenceError on its first call.",
};

/** The one primitive library of a repo: Base UI, or Radix until a repo migrates. */
const PRIMITIVES = {
  "base-ui": {
    linkInButton: {
      selector:
        'JSXElement[openingElement.name.name="Button"] > JSXElement[openingElement.name.name="Link"]',
      message:
        "A link that looks like a button is the Link with buttonVariants(): <Link className={buttonVariants()}>. Never a Button around a Link.",
    },
    banned: {
      patterns: [
        { group: ["@radix-ui/**", "@headlessui/**", "@mui/**"], message: "Base UI (@base-ui/react) is the one primitive library." },
        { group: ["@base-ui-components/**"], message: "Base UI is @base-ui/react since v1." },
      ],
      paths: [
        { name: "radix-ui", message: "Base UI (@base-ui/react) is the one primitive library." },
        { name: "react-aria-components", message: "Base UI (@base-ui/react) is the one primitive library." },
      ],
    },
  },
  radix: {
    linkInButton: {
      selector:
        'JSXElement[openingElement.name.name="Button"]:not(:has(JSXOpeningElement > JSXAttribute[name.name="asChild"])) > JSXElement[openingElement.name.name="Link"]',
      message: "Use asChild for a Button that is a Link.",
    },
    banned: {
      patterns: [
        { group: ["@base-ui/**", "@base-ui-components/**", "@headlessui/**", "@mui/**"], message: "Radix is the one primitive library of this repo until it migrates to Base UI." },
      ],
      paths: [
        { name: "react-aria-components", message: "Radix is the one primitive library of this repo until it migrates to Base UI." },
      ],
    },
  },
};

const classNameSelectors = [
  {
    selector:
      'JSXAttribute[name.name="className"] > JSXExpressionContainer > TemplateLiteral',
    message:
      "No template-literal class names; use cn().",
  },
];

const loadsAppRouterSelector = {
  selector:
    'ImportDeclaration[importKind!="type"][source.value=/(^|\\/)_app$/]',
  message:
    "A test makes its caller from the routers that it calls (callerFactoryOf, test/caller.ts), not from the app router: a test that loads the app router runs on each change of each router.",
};

const backendTestSelectors = [
  loadsAppRouterSelector,
  {
    selector: "CallExpression[callee.property.name=/^toHaveBeenCalled/]",
    message:
      "Assert the outcome (the response, the rows, the fake's record), never that an internal function was called.",
  },
  {
    selector:
      'NewExpression[callee.name="Date"][arguments.length=0], CallExpression[callee.object.name="Math"][callee.property.name="random"]',
    message:
      "A test never reads the clock or randomness: inject now() and uuid().",
  },
  mocksOwnModuleSelector,
  {
    selector:
      'CallExpression[callee.name="it"] BlockStatement > :matches(ForStatement, ForOfStatement, ForInStatement, WhileStatement, IfStatement)',
    message: "A test body has no loop and no condition: one test, one path.",
  },
];

/**
 * @param {string[]} trees The top-level folders the gates apply to.
 * @param {{ pages?: string[], primitives?: "base-ui" | "radix", providerHome?: boolean }} [options]
 *   `pages`: globs of the route files that need loading.tsx and error.tsx
 *   beside them. With `pages`, the error files of `app/` are checked too.
 *   `primitives`: the one primitive library, `base-ui` unless the repo is
 *   still on Radix.
 *   `providerHome`: true for the telemetry package, the one package that
 *   names the observability provider.
 */
export function gates(trees, options = {}) {
  const primitives = PRIMITIVES[options.primitives ?? "base-ui"];
  const patterns = options.providerHome ? [] : providerPatterns;
  const tsxSyntaxSelectors = [primitives.linkInButton, ...classNameSelectors];
  const glob = (suffix) => trees.map((tree) => `${tree}/${suffix}`);
  const tsFiles = glob("**/*.ts");
  const tsxFiles = glob("**/*.tsx");

  return [
    // --- shipped React and a11y rules raised to error ---
    {
      files: [...tsFiles, ...tsxFiles],
      rules: {
        "react/no-deriving-state-in-effects": "error",
        "react/exhaustive-deps": "error",
        "jsx-a11y/control-has-associated-label": "error",
        "jsx-a11y/label-has-associated-control": "error",
        "no-restricted-imports": [
          "error",
          { paths: [trpcReactQueryPath], patterns },
        ],
      },
    },

    // --- no forced types (.ts, tests ignored) ---
    {
      files: tsFiles,
      excludeFiles: testIgnores,
      rules: {
        "nstack/restricted-syntax": ["error", ...forcedAssertionSelectors],
      },
    },

    // --- factories, names not bodies, no empty catch: every backend .ts file ---
    {
      files: tsFiles,
      excludeFiles: [...testIgnores, "**/ui/**", "components/ui/**", "app/**"],
      rules: {
        "nstack/restricted-syntax": ["error", ...backendGlobSyntaxSelectors],
        "no-empty": ["error", { allowEmptyCatch: false }],
      },
    },

    // --- a service: no class, no transaction, no query, no tRPC ---
    {
      files: glob("**/*.service.ts"),
      excludeFiles: testIgnores,
      rules: {
        "nstack/restricted-syntax": ["error", ...layerSyntaxSelectors],
        "no-await-in-loop": "error",
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "drizzle-orm",
                message:
                  "A service holds no SQL or ORM: the repo owns each query.",
              },
              {
                name: "@trpc/server",
                message:
                  "A service holds no tRPC: it returns a failure, and the entry point hands it to the client.",
              },
              dbClientPath,
              trpcReactQueryPath,
            ],
            patterns,
          },
        ],
      },
    },

    // --- a repo: no class, no transaction, no raw SQL ---
    {
      files: glob("**/*.repo.ts"),
      excludeFiles: testIgnores,
      rules: {
        "nstack/restricted-syntax": ["error", ...repoSyntaxSelectors],
        "no-await-in-loop": "error",
        "no-restricted-imports": [
          "error",
          { paths: [dbClientPath, trpcReactQueryPath], patterns },
        ],
      },
    },

    // --- an entry point never queries: router, MCP tool, workflow, eve tool body ---
    {
      files: [
        ...glob("**/*.router.ts"),
        ...glob("**/mcp/**/*.ts"),
        ...glob("**/workflows/**/*.ts"),
        ...glob("**/*.tool.ts"),
      ],
      excludeFiles: testIgnores,
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "drizzle-orm",
                message:
                  "An entry point never queries the database: it hands db to a repo factory.",
              },
              trpcReactQueryPath,
            ],
            patterns,
          },
        ],
      },
    },

    // --- the first doc comment of a backend file states its one concern ---
    {
      files: [
        ...glob("**/api/**/*.ts"),
        ...glob("**/db/**/*.ts"),
        ...glob("**/mcp/**/*.ts"),
        ...glob("**/workflows/**/*.ts"),
      ],
      excludeFiles: testIgnores,
      rules: { "nstack/one-concern-sentence": "error" },
    },

    // --- an eve tool file: defineTool at module scope, no query ---
    {
      files: ["agent/tools/*.ts"],
      rules: {
        "nstack/restricted-syntax": [
          "error",
          eveToolSelector,
          ...backendGlobSyntaxSelectors,
        ],
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "drizzle-orm",
                message:
                  "An entry point never queries the database: it hands db to a repo factory.",
              },
              trpcReactQueryPath,
            ],
            patterns,
          },
        ],
      },
    },

    // --- one primitive library, asChild links, class names, the md: step: every .tsx file ---
    {
      files: tsxFiles,
      rules: {
        "nstack/responsive-md-step": "error",
        "nstack/restricted-syntax": ["error", ...tsxSyntaxSelectors],
        "no-restricted-imports": [
          "error",
          {
            patterns: [...primitives.banned.patterns, ...patterns],
            paths: [
              ...primitives.banned.paths,
              trpcReactQueryPath,
            ],
          },
        ],
      },
    },
    {
      files: tsxFiles,
      excludeFiles: testIgnores,
      rules: {
        "nstack/restricted-syntax": [
          "error",
          ...tsxSyntaxSelectors,
          ...forcedAssertionSelectors,
        ],
      },
    },

    // --- backend tests: assert outcomes, exact values, no clock ---
    {
      files: glob("**/*.test.ts"),
      rules: {
        "nstack/restricted-syntax": [
          "error",
          ...backendTestSelectors,
          {
            selector: 'CallExpression[callee.property.name="toBeDefined"]',
            message:
              "Assert the exact value: toBeDefined passes for any value.",
          },
          {
            selector: "CallExpression[callee.property.name=/^toBeLessThan/]",
            message:
              "Assert the exact value, never a bound: a bound hides a change. A statement budget asserts its exact count.",
          },
        ],
      },
    },

    // --- the same test rules for a *.test.tsx file ---
    {
      files: glob("**/*.test.tsx"),
      rules: {
        "nstack/restricted-syntax": [
          "error",
          ...tsxSyntaxSelectors,
          ...backendTestSelectors,
        ],
      },
    },

    // --- e2e-tests, the two layers: no test draws a component ---
    {
      files: [...glob("**/ui/**/*.test.ts"), ...glob("**/ui/**/*.test.tsx")],
      rules: {
        "nstack/restricted-syntax": [
          "error",
          {
            selector: "Program",
            message:
              "e2e-tests: no component-test layer. An end-to-end flow in the e2e package proves a screen.",
          },
        ],
      },
    },

    // --- a fixture of the tests does not load the app router ---
    {
      files: glob("**/__fixtures__/**"),
      rules: { "nstack/restricted-syntax": ["error", loadsAppRouterSelector] },
    },

    // --- a test file is named after its source ---
    {
      files: [
        ...glob("**/__tests__/*.test.ts"),
        ...glob("**/__tests__/*.test.tsx"),
      ],
      rules: { "nstack/test-named-after-source": "error" },
    },

    // --- tokens and stock sizes, icon button names, no
    // loading branch under Suspense, derived query keys, server queries not
    // awaited. The shadcn kit is left as shadcn ships it. ---
    {
      files: [...tsFiles, ...tsxFiles],
      excludeFiles: [...testIgnores, "components/ui/**", "src/components/**"],
      rules: {
        "nstack/tokens-only": "error",
        "nstack/icon-button-name": "error",
        "nstack/suspense-no-loading-branch": "error",
        "nstack/derived-query-key": "error",
        "nstack/prefetch-not-awaited": "error",
        "nstack/no-nested-button": "error",
        "nstack/effect-no-fetch": "error",
        "nstack/no-props-in-state": "error",
        "nstack/field-orientation": "error",
        "nstack/optimistic-toggle": "error",
        "nstack/stale-time-above-zero": "error",
        "nstack/one-freshness-layer": "error",
        "jsx-a11y/click-events-have-key-events": "error",
        "jsx-a11y/no-static-element-interactions": "error",
      },
    },

    // --- one QueryClient factory: makeQueryClient in the wiring ---
    {
      files: [...tsFiles, ...tsxFiles],
      excludeFiles: [...testIgnores, "lib/trpc/query-client.ts"],
      rules: { "nstack/one-query-client": "error" },
    },

    // --- a layout reads no runtime data ---
    {
      files: glob("**/layout.tsx"),
      rules: { "nstack/layout-no-runtime-data": "error" },
    },

    // --- never disable zoom; no component tests ---
    {
      files: [...tsFiles, ...tsxFiles],
      rules: {
        "nstack/no-zoom-lock": "error",
        "nstack/no-component-test": "error",
      },
    },

    // --- the one handler shows a failed mutation ---
    {
      files: [...tsFiles, ...tsxFiles],
      excludeFiles: ["lib/trpc/failure.ts"],
      rules: { "nstack/failure-channel": "error" },
    },

    // --- a fetching segment has loading and error
    // files, and each error file is the shared error page ---
    ...(options.pages
      ? [
          {
            files: options.pages,
            rules: { "nstack/segment-has-loading-and-error": "error" },
          },
          {
            files: ["app/layout.tsx", "app/**/error.tsx", "app/global-error.tsx"],
            rules: { "nstack/error-file-is-shared-page": "error" },
          },
        ]
      : []),
  ];
}
