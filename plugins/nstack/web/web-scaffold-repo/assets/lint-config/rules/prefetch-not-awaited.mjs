// A page starts its queries and does not await them, so the HTML streams.
// The two cases that await (the content must be in the first HTML, or the
// query is so fast that a skeleton is flicker) take a disable comment that
// names the case. A client component may await a query in a handler.
import { startsQuery } from "./query-start.mjs";

function awaitsQuery(node) {
  if (startsQuery(node)) return true;
  const isAll = node?.type === "CallExpression" && node.callee?.object?.name === "Promise" && node.callee?.property?.name === "all";
  return isAll && node.arguments[0]?.type === "ArrayExpression" && node.arguments[0].elements.some(startsQuery);
}

function isClientModule(program) {
  return program.body.some((statement) => statement.directive === "use client");
}

const prefetchNotAwaitedRule = {
  meta: {
    type: "problem",
    docs: { description: "A server query is not awaited." },
    messages: {
      awaited:
        "Do not await queryClient.query(...) or infiniteQuery(...) on the server: it blocks the HTML on the query. Await only when the content must be in the first HTML (a public page) or the query is too fast for a skeleton; then use one await Promise.all([...]) with a disable comment that names the case.",
    },
    schema: [],
  },
  create(context) {
    let client = false;
    return {
      Program(node) {
        client = isClientModule(node);
      },
      AwaitExpression(node) {
        if (!client && awaitsQuery(node.argument)) context.report({ node, messageId: "awaited" });
      },
    };
  },
};

export default prefetchNotAwaitedRule;
