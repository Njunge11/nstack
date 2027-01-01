import { defineConfig } from "oxlint"

// The rules for the scripts of nstack: those of packages/oxlint-config/mobile.js that need no app.
export default defineConfig({
  plugins: ["unicorn", "oxc"],
  // SonarSource's plugin gives cognitive complexity, and regexp the rules of a regex.
  jsPlugins: ["eslint-plugin-sonarjs", "eslint-plugin-regexp"],
  categories: { correctness: "error" },
  rules: {
    // McCabe's limit of 10 paths through a function (NIST SP 500-235).
    complexity: ["error", 10],
    // SonarSource's default limit of 15 for how hard a function is to read.
    "sonarjs/cognitive-complexity": ["error", 15],
    "unicorn/prefer-string-starts-ends-with": "error",
    "unicorn/prefer-includes": "error",
    "unicorn/prefer-string-replace-all": "error",
    "unicorn/prefer-regexp-test": "error",
    "regexp/no-super-linear-backtracking": "error",
  },
})
