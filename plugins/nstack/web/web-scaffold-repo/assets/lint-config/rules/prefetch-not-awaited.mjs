// A page fires its prefetches and does not await them, so the HTML streams.
// The two cases that await (the content must be in the first HTML, or the
// query is so fast that a skeleton is flicker) take a disable comment that
// names the case.

function isPrefetch(node) {
  return node?.type === "CallExpression" && (node.callee?.name === "prefetch" || node.callee?.property?.name === "prefetch");
}

function prefetchesIn(node) {
  if (isPrefetch(node)) return true;
  const isAll = node?.type === "CallExpression" && node.callee?.object?.name === "Promise" && node.callee?.property?.name === "all";
  return isAll && node.arguments[0]?.type === "ArrayExpression" && node.arguments[0].elements.some(isPrefetch);
}

const prefetchNotAwaitedRule = {
  meta: {
    type: "problem",
    docs: { description: "A prefetch is not awaited." },
    messages: {
      awaited:
        "Do not await a prefetch: it blocks the HTML on the query. Await only when the content must be in the first HTML (a public page) or the query is too fast for a skeleton; then use one await Promise.all([...]) with a disable comment that names the case.",
    },
    schema: [],
  },
  create(context) {
    return {
      AwaitExpression(node) {
        if (prefetchesIn(node.argument)) context.report({ node, messageId: "awaited" });
      },
    };
  },
};

export default prefetchNotAwaitedRule;
