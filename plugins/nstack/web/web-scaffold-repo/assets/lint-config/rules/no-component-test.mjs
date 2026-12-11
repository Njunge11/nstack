// No test draws a component or mocks the network: a Playwright flow in the
// e2e package tests a screen.

const BANNED = /^(@testing-library\/|jsdom$|happy-dom$|msw(\/|$)|@vitest\/browser)/;

const noComponentTestRule = {
  meta: {
    type: "problem",
    docs: { description: "No component tests." },
    messages: {
      componentTest:
        "No component tests: no jsdom, no React Testing Library, no mocked network. A Playwright flow in packages/e2e tests a screen.",
    },
    schema: [],
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        if (BANNED.test(node.source.value)) context.report({ node, messageId: "componentTest" });
      },
    };
  },
};

export default noComponentTestRule;
