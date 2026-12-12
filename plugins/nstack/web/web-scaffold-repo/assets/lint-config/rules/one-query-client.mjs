// The app has one QueryClient factory, makeQueryClient in
// lib/trpc/query-client.ts. The server shares one client per request through
// cache(), as the tRPC Server Components setup does; the browser keeps one
// client per tab. A second QueryClient splits the cache.

const oneQueryClientRule = {
  meta: {
    type: "problem",
    docs: { description: "No QueryClient outside the wiring." },
    messages: {
      second:
        "No new QueryClient here. Use getQueryClient() on the server or useQueryClient() in the browser; makeQueryClient in lib/trpc/query-client.ts is the one factory.",
    },
    schema: [],
  },
  create(context) {
    return {
      NewExpression(node) {
        if (node.callee?.name === "QueryClient") context.report({ node, messageId: "second" });
      },
    };
  },
};

export default oneQueryClientRule;
