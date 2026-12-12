// TanStack Query owns the freshness of the data. No Next.js fetch cache and no
// route revalidate beside it.

const oneFreshnessLayerRule = {
  meta: {
    type: "problem",
    docs: { description: "No Next.js data cache beside TanStack Query." },
    messages: {
      nextCache: "TanStack Query owns the freshness of the data: no route revalidate, no fetch cache and no next.revalidate.",
    },
    schema: [],
  },
  create(context) {
    return {
      ExportNamedDeclaration(node) {
        for (const d of node.declaration?.declarations ?? []) {
          if (d.id?.name === "revalidate") context.report({ node, messageId: "nextCache" });
        }
      },
      Property(node) {
        const key = node.key?.name ?? node.key?.value;
        const value = node.value?.value;
        if ((key === "cache" && (value === "force-cache" || value === "default")) || (key === "revalidate" && node.parent?.parent?.key?.name === "next")) {
          context.report({ node, messageId: "nextCache" });
        }
      },
    };
  },
};

export default oneFreshnessLayerRule;
