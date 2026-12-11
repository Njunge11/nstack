import { jigPlugin } from "{{SCOPE}}/lint-config/next";
import { defineConfig } from "oxlint";

/**
 * The lint gate of the end-to-end tests. Playwright's best practices name
 * one rule: a Playwright call with no `await` passes without running, and
 * `no-floating-promises` refuses it.
 *
 * A flow sets no time limit of its own. `flowSteps` gives a test the limit
 * of the config for each step, so a step that hangs fails in that time. A
 * raised limit of a test hides the hang for the length of that limit.
 */
const NO_LIMIT =
  "A flow sets no time limit: each step of flowSteps has the limit of the config (support/steps.ts). Make two steps of a step that needs more time.";

/**
 * The faults that make a run pass or fail at random, each with one fixed
 * shape in the code (e2e-tests, Review checklist and "A test that fails").
 * They apply to each file of the package: a flow, a helper and the config.
 */
const GUARDS = [
  {
    selector: "CallExpression[callee.property.name='waitForTimeout']",
    message:
      "No fixed wait: it is too short on a busy machine and too long on a free one. Use an assertion that waits: `await expect(locator).toBeVisible()`.",
  },
  {
    selector: "Literal[value='networkidle']",
    message:
      "A quiet network is not the sign that a screen is ready (e2e-tests 4): the app prefetches without end. Wait for what the screen shows.",
  },
  {
    selector: "CallExpression[callee.property.name=/^(skip|fixme|only)$/]",
    message:
      "No test is skipped and no run is narrowed to one test. Fix the app or the test.",
  },
  {
    selector: "CallExpression[callee.property.name='serial']",
    message:
      "No serial mode: steps that build on each other are one test, with one step of flowSteps per step.",
  },
  {
    selector: "Property[key.name='mode'][value.value='serial']",
    message:
      "No serial mode: steps that build on each other are one test, with one step of flowSteps per step.",
  },
  {
    selector:
      "CallExpression[callee.property.name=/^(toHaveScreenshot|toMatchSnapshot)$/]",
    message:
      "No pixel baseline: it is a picture of what the builder made. Use `expectDesign` or `shot`, which compare the screen with the design.",
  },
  {
    selector: "Property[key.name='retries']",
    message:
      "No second try: a test that passes on a second try still has a cause. Find it in the trace and remove it.",
  },
];
export default defineConfig({
  plugins: ["typescript"],
  jsPlugins: [jigPlugin],
  categories: { correctness: "off" },
  options: { typeAware: true, denyWarnings: true },
  ignorePatterns: [".output/**"],
  rules: {
    "typescript/no-floating-promises": "error",
    "nstack/restricted-syntax": ["error", ...GUARDS],
  },
  overrides: [
    {
      files: ["flows/**/*.ts"],
      rules: {
        // An override replaces the options of a rule, so a flow gets the guards again.
        "nstack/restricted-syntax": [
          "error",
          ...GUARDS,
          {
            selector: "CallExpression[callee.property.name='locator'][arguments.0.type='Literal']",
            message:
              "Locate by what a person sees: getByRole, getByLabel or getByText, not a CSS or XPath string. A part with no role gets its locator in a helper of support/.",
          },
          {
            selector:
              "CallExpression[callee.object.name='test'][callee.property.name=/^(setTimeout|slow)$/]",
            message: NO_LIMIT,
          },
          {
            selector:
              "CallExpression[callee.property.name='setTimeout'][callee.object.type='CallExpression'][callee.object.callee.property.name='info']",
            message: NO_LIMIT,
          },
          {
            selector:
              "CallExpression[callee.property.name='configure'] > ObjectExpression > Property[key.name='timeout']",
            message: NO_LIMIT,
          },
          {
            selector:
              "CallExpression[callee.object.name='test'][callee.property.name='step'] > ObjectExpression > Property[key.name='timeout']",
            message: NO_LIMIT,
          },
        ],
      },
    },
  ],
});
