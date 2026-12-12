// A layout reads no runtime data: cookies() or headers() in a layout blocks
// the navigation, and loading.tsx shows no fallback for it (Next.js,
// loading.js). Read it in the page, or in a component under its own Suspense.

const RUNTIME = new Set(["cookies", "headers", "draftMode"]);

const layoutNoRuntimeDataRule = {
  meta: {
    type: "problem",
    docs: { description: "No cookies() or headers() in a layout." },
    messages: {
      runtime: "No {{name}}() in a layout: it blocks the navigation and loading.tsx shows nothing. Read it in the page, or in a component under its own Suspense.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (RUNTIME.has(node.callee?.name)) context.report({ node, messageId: "runtime", data: { name: node.callee.name } });
      },
    };
  },
};

export default layoutNoRuntimeDataRule;
