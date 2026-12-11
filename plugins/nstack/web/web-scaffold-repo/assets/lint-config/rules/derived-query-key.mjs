// A query key comes from `queryOptions`, never by hand: a hand-written key
// drifts from the key of the query, and an invalidation misses it.

const derivedQueryKeyRule = {
  meta: {
    type: "problem",
    docs: { description: "No hand-written query key." },
    messages: {
      handKey:
        "No hand-written query key. Use the tRPC options (trpc.x.queryOptions(input)) and invalidate with trpc.x.queryFilter().",
    },
    schema: [],
  },
  create(context) {
    return {
      Property(node) {
        const key = node.key?.name ?? node.key?.value;
        if (key === "queryKey" && node.value?.type === "ArrayExpression") {
          context.report({ node, messageId: "handKey" });
        }
      },
    };
  },
};

export default derivedQueryKeyRule;
