// With server rendering, staleTime is above 0, or the client refetches each
// query right after hydration (TanStack Query, SSR guide).

const staleTimeAboveZeroRule = {
  meta: {
    type: "problem",
    docs: { description: "staleTime is above 0." },
    messages: { zero: "staleTime 0 refetches each query right after hydration. Set it above 0 (30–60 s)." },
    schema: [],
  },
  create(context) {
    return {
      Property(node) {
        const key = node.key?.name ?? node.key?.value;
        if (key === "staleTime" && node.value?.type === "Literal" && node.value.value === 0) {
          context.report({ node, messageId: "zero" });
        }
      },
    };
  },
};

export default staleTimeAboveZeroRule;
