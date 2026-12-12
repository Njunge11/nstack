// An effect neither fetches the data that the screen renders nor hands data
// to a parent (react.dev, "You Might Not Need an Effect"). The server
// prefetches and the client reads with useSuspenseQuery; the parent passes
// data down, or the update runs in the event handler.

const EFFECTS = new Set(["useEffect", "useLayoutEffect"]);

function inEffect(node) {
  for (let at = node.parent; at; at = at.parent) {
    if (at.type === "CallExpression" && EFFECTS.has(at.callee?.name)) return true;
    if (at.type === "Program") return false;
  }
  return false;
}

const effectNoFetchRule = {
  meta: {
    type: "problem",
    docs: { description: "No data fetching and no callback prop in an effect." },
    messages: {
      fetches:
        "No data fetching in an effect. Prefetch on the server and read with useSuspenseQuery, or use useQuery for data that a user action asks for.",
      callsParent:
        "No callback prop in an effect. Run the update in the event handler that caused it, or let the parent pass the data down.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!inEffect(node)) return;
        const callee = node.callee;
        const name = callee?.name ?? callee?.property?.name;
        if (name === "fetch" || name === "fetchQuery" || (callee?.type === "MemberExpression" && name === "query")) {
          context.report({ node, messageId: "fetches" });
        } else if (callee?.type === "Identifier" && /^on[A-Z]/.test(callee.name)) {
          context.report({ node, messageId: "callsParent" });
        }
      },
    };
  },
};

export default effectNoFetchRule;
