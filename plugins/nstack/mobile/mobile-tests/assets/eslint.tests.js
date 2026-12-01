// The lint rules of the test skill. A test file is `src/features/<feature>/api/<feature>.routes.test.ts`.
const rule = (selector, message) => ({ selector, message })

// An assertion with an expected value, and what a literal is.
const matcher = "CallExpression[callee.property.name=/^to(Be|Equal|StrictEqual|MatchObject|Contain|ContainEqual|HaveLength)$/]"
const literal = "Literal, UnaryExpression, ObjectExpression, ArrayExpression, TemplateLiteral[expressions.length=0]"
const inside = "Each value inside an expected object or an expected list is a literal: no `expect.any`, no variable, no operator and no function call. For a value that the test cannot know (an id, a cursor), leave its key out of the expected object and prove it with the next request."

const syntax = [
  rule("NewExpression[callee.name='Date'][arguments.length=0]", "No test reads the system clock. The test clock starts at 0: move it with `TestClock.adjust`."),
  rule("CallExpression[callee.object.name='Date'][callee.property.name='now']", "No test reads the system clock. The test clock starts at 0: move it with `TestClock.adjust`."),
  rule("CallExpression[callee.object.name='Math'][callee.property.name='random']", "The result of a test must not depend on a random value."),
  rule(":matches(ForStatement, ForInStatement, ForOfStatement, WhileStatement, DoWhileStatement, IfStatement, SwitchStatement, ConditionalExpression)", "A test has no loop and no condition. Write each expected row out."),
  rule(`${matcher} > :not(${literal}).arguments`, "An expected value is a literal. It has no operator, no string concatenation and no function call."),
  rule(`${matcher} > :matches(ObjectExpression, ArrayExpression).arguments Property > :not(${literal}).value`, inside),
  rule(`${matcher} > :matches(ObjectExpression, ArrayExpression).arguments ArrayExpression > :not(${literal})`, inside),
  rule(`${matcher} > ArrayExpression.arguments > :not(${literal})`, inside),
  rule(`${matcher} > :matches(ObjectExpression, ArrayExpression).arguments ObjectExpression > SpreadElement`, inside),
  rule(`${matcher} > ObjectExpression.arguments > SpreadElement`, inside),
  rule("CallExpression[callee.property.name=/^toHaveBeen/]", "Never assert that a function of ours was called. Assert the answer, the stored state, or what a fake received."),
  rule("ImportSpecifier[imported.name='vi']", "A test replaces no code of ours. The fake of a third-party service is a test layer."),
  rule("CallExpression[callee.name=/^(setTimeout|setInterval|sleep)$/]", "No test sleeps. Move the test clock with `TestClock.adjust`."),
  rule("CallExpression[callee.object.name='Effect'][callee.property.name=/^(sleep|delay)$/]", "No test sleeps. Move the test clock with `TestClock.adjust`."),
  rule("CallExpression[callee.name='fetch']", "A backend test sends each request with `request` of the test app. No test sends a request to a system outside the test machine."),
  rule("MemberExpression[property.name=/^(skip|skipIf|only|todo|fails|flakyTest)$/]", "Fix the cause of the failure. No skip, no retry and no second run."),
  rule("Property[key.name=/^(retry|repeats)$/]", "Fix the cause of the failure. No skip, no retry and no second run."),
  rule("ImportDeclaration[source.value='vitest']", "Import `expect` and `layer` from `@effect/vitest`.")
]

module.exports = [
  {
    files: ["src/**/*.test.ts"],
    rules: {
      // A test file is Worker code: it writes `ReadonlyArray<A>`, and `cloudflare:workers` is a module of the Worker runtime.
      "@typescript-eslint/array-type": "off",
      "import/no-unresolved": ["error", { ignore: ["^cloudflare:"] }],
      "no-restricted-syntax": ["error", ...syntax]
    }
  },
  {
    // The test clock sets the time of a service only when the service reads the clock of Effect.
    files: ["src/features/*/api/*.service.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        rule("NewExpression[callee.name='Date'][arguments.length=0]", "A service reads the time with `Clock.currentTimeMillis`. No test can set the system clock."),
        rule("CallExpression[callee.object.name='Date'][callee.property.name='now']", "A service reads the time with `Clock.currentTimeMillis`. No test can set the system clock.")
      ]
    }
  },
  {
    // The data script of a flow runs in Maestro, with the globals of Maestro.
    files: ["src/features/*/e2e/*.js", ".maestro/*.js"],
    languageOptions: { globals: { http: "readonly", json: "readonly", output: "writable", API_URL: "readonly" } }
  },
  {
    // Two kinds of test only. A service, a repository, a helper, a component and a hook get no test of their own.
    files: ["src/**/*.test.ts", "src/**/*.test.tsx", "src/**/*.spec.ts", "src/**/*.spec.tsx", "src/**/__tests__/**"],
    ignores: ["src/features/*/api/*.routes.test.ts"],
    rules: { "no-restricted-syntax": ["error", rule("Program", "A backend test is `src/features/<feature>/api/<feature>.routes.test.ts`. An end-to-end test is `src/features/<feature>/e2e/<scenario>.yaml`. No other test file exists.")] }
  }
]
