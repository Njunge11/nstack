// A component that reads `useSuspenseQuery` suspends: its boundary shows the
// skeleton. It never also reads `isLoading`.

const SUSPENSE_HOOKS = new Set(["useSuspenseQuery", "useSuspenseQueries", "useSuspenseInfiniteQuery"]);
const FUNCTIONS = ["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"];

const suspenseNoLoadingBranchRule = {
  meta: {
    type: "problem",
    docs: { description: "No isLoading in a component that uses useSuspenseQuery." },
    messages: {
      loadingBranch:
        "This component uses useSuspenseQuery, so it suspends and its Suspense boundary shows the skeleton. Remove the isLoading branch.",
    },
    schema: [],
  },
  create(context) {
    const stack = [];
    const enter = () => stack.push({ suspends: false, reads: [] });
    const exit = () => {
      const scope = stack.pop();
      if (!scope?.suspends) return;
      const seen = new Set();
      for (const node of scope.reads) {
        if (seen.has(node.start)) continue;
        seen.add(node.start);
        context.report({ node, messageId: "loadingBranch" });
      }
    };
    const handlers = {
      CallExpression(node) {
        if (SUSPENSE_HOOKS.has(node.callee?.name) && stack.length) stack[stack.length - 1].suspends = true;
      },
      Identifier(node) {
        if (node.name === "isLoading" && stack.length) stack[stack.length - 1].reads.push(node);
      },
    };
    for (const type of FUNCTIONS) {
      handlers[type] = enter;
      handlers[`${type}:exit`] = exit;
    }
    return handlers;
  },
};

export default suspenseNoLoadingBranchRule;
