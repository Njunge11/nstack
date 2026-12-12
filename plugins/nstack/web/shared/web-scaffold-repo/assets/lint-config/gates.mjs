/**
 * The nstack lint gates as oxlint overrides. A rule that lint checks is not
 * written in a skill: its message here states it.
 *
 * `gates(trees)` scopes every entry to the given top-level folders, so an app
 * passes its feature trees and a package passes `["src"]`. A later entry
 * replaces the options of a rule that an earlier entry set for the same file.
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
    "trpc-backend-standards 23: function returns a function to bind a dependency.",
};
const factoryMethodBodySelector = {
  selector:
    'ReturnStatement > ObjectExpression > Property > :matches(ArrowFunctionExpression, FunctionExpression)[body.type="BlockStatement"]',
  message:
    "trpc-backend-standards 24: factory writes a method body inside the returned object.",
};
const inlineMultilineCallbackSelector = {
  selector:
    'CallExpression[callee.name!=/^(it|test|describe|beforeEach|afterEach|beforeAll|afterAll)$/] > ArrowFunctionExpression[body.type="BlockStatement"][body.body.length>1]',
  message:
    "trpc-backend-standards 25: multi-line inline function as a call argument.",
};
const forcedAssertionSelectors = [
  {
    selector: 'TSAsExpression[typeAnnotation.type="TSNeverKeyword"]',
    message:
      "trpc-backend-standards 31: `as never` forces a type; type the value at its source.",
  },
  {
    selector:
      'TSAsExpression[expression.type="TSAsExpression"][expression.typeAnnotation.type=/^TS(Any|Unknown)Keyword$/]',
    message:
      "trpc-backend-standards 31: double assertion (`as unknown as T`) forces a type; type the value at its source.",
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
    "trpc-backend-standards 2: a lower layer must not import the db client directly.",
};

const mocksOwnModuleSelector = {
  selector:
    'CallExpression[callee.object.name="vi"][callee.property.name="mock"][arguments.0.value=/^([.@]|{{SCOPE}})/]',
  message: "trpc-backend-tests 6: mocks our own repo or service.",
};

const layerSyntaxSelectors = [
  {
    selector: "ClassDeclaration",
    message:
      "trpc-backend-standards 2: service or repo must not be a class or a singleton.",
  },
  {
    selector: 'CallExpression[callee.property.name="transaction"]',
    message:
      "trpc-backend-standards 11: repo holds business logic, validation, or starts a transaction.",
  },
  {
    selector:
      'CallExpression[callee.property.name="select"][arguments.length=0]',
    message:
      "trpc-backend-standards 16: SELECT * — pass explicit columns to .select().",
  },
  ...backendGlobSyntaxSelectors,
];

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
    "trpc-backend-tests 17: a test makes its caller from the routers that it calls (callerFactoryOf, test/caller.ts), not from the app router. A test that loads the app router runs on each change of each router.",
};

const backendTestSelectors = [
  loadsAppRouterSelector,
  {
    selector: "CallExpression[callee.property.name=/^toHaveBeenCalled/]",
    message: "trpc-backend-tests 1: asserts an internal call, toHaveBeenCalled.",
  },
  {
    selector:
      'NewExpression[callee.name="Date"][arguments.length=0], CallExpression[callee.object.name="Math"][callee.property.name="random"]',
    message: "trpc-backend-tests 5: reads the clock or randomness.",
  },
  mocksOwnModuleSelector,
  {
    selector:
      'CallExpression[callee.name="it"] BlockStatement > :matches(ForStatement, ForOfStatement, ForInStatement, WhileStatement, IfStatement)',
    message: "trpc-backend-tests 9: poor name; logic in the body.",
  },
];

/**
 * @param {string[]} trees The top-level folders the gates apply to.
 * @param {{ pages?: string[], primitives?: "base-ui" | "radix" }} [options]
 *   `pages`: globs of the route files that need loading.tsx and error.tsx
 *   beside them. With `pages`, the error files of `app/` are checked too.
 *   `primitives`: the one primitive library, `base-ui` unless the repo is
 *   still on Radix.
 */
export function gates(trees, options = {}) {
  const primitives = PRIMITIVES[options.primitives ?? "base-ui"];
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
        "no-restricted-imports": ["error", { paths: [trpcReactQueryPath] }],
      },
    },

    // --- trpc-backend-standards 31: no forced types (.ts, tests ignored) ---
    {
      files: tsFiles,
      excludeFiles: testIgnores,
      rules: {
        "nstack/restricted-syntax": ["error", ...forcedAssertionSelectors],
      },
    },

    // --- trpc-backend-standards 19, 23, 24, 25: every backend .ts file ---
    {
      files: tsFiles,
      excludeFiles: [...testIgnores, "**/ui/**", "components/ui/**", "app/**"],
      rules: {
        "nstack/restricted-syntax": ["error", ...backendGlobSyntaxSelectors],
        "no-empty": ["error", { allowEmptyCatch: false }],
      },
    },

    // --- trpc-backend-standards 2, 10, 11, 14, 16: service.ts ---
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
                message: "trpc-backend-standards 10: service holds SQL concerns.",
              },
              {
                name: "@trpc/server",
                message: "trpc-backend-standards 10: service holds tRPC concerns.",
              },
              dbClientPath,
              trpcReactQueryPath,
            ],
          },
        ],
      },
    },

    // --- trpc-backend-standards 2, 11, 14, 16: repo.ts ---
    {
      files: glob("**/*.repo.ts"),
      excludeFiles: testIgnores,
      rules: {
        "nstack/restricted-syntax": ["error", ...layerSyntaxSelectors],
        "no-await-in-loop": "error",
        "no-restricted-imports": [
          "error",
          { paths: [dbClientPath, trpcReactQueryPath] },
        ],
      },
    },

    // --- trpc-backend-standards 3: router.ts is an entry point ---
    {
      files: glob("**/*.router.ts"),
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "drizzle-orm",
                message:
                  "trpc-backend-standards 3: entry point must not query the DB directly; hand db to a repo factory.",
              },
              trpcReactQueryPath,
            ],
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
            patterns: primitives.banned.patterns,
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

    // --- trpc-backend-tests 1, 3, 5, 6, 9, 14: *.test.ts ---
    {
      files: glob("**/*.test.ts"),
      rules: {
        "nstack/restricted-syntax": [
          "error",
          ...backendTestSelectors,
          {
            selector: 'CallExpression[callee.property.name="toBeDefined"]',
            message:
              "trpc-backend-tests 3: no setup, invocation, or specific assertion; toBeDefined.",
          },
          {
            selector: "CallExpression[callee.property.name=/^toBeLessThan/]",
            message:
              "trpc-backend-tests 14: budget test on a fake; toBeLessThan; count read off the implementation.",
          },
        ],
      },
    },

    // --- trpc-backend-tests 1, 5, 6, 9: *.test.tsx ---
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

    // --- trpc-backend-tests 10: a test file is named after its source ---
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
