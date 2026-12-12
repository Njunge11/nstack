// A call that starts a query on the query client:
// `queryClient.query(trpc.x.queryOptions(input))` or
// `queryClient.infiniteQuery(trpc.x.infiniteQueryOptions(input, opts))`.
// The client is `getQueryClient()`, a name that ends in `queryClient`, or the
// argument is tRPC options; `db.query(...)` and `pool.query(...)` do not count.

const METHODS = new Set(["query", "infiniteQuery"]);
const OPTIONS = new Set(["queryOptions", "infiniteQueryOptions"]);

function isQueryClient(node) {
  if (node?.type === "Identifier") return /queryClient$/i.test(node.name) || node.name === "qc";
  if (node?.type === "CallExpression") return node.callee?.name === "getQueryClient";
  return false;
}

function isTrpcOptions(node) {
  return node?.type === "CallExpression" && OPTIONS.has(node.callee?.property?.name);
}

export function startsQuery(node) {
  if (node?.type !== "CallExpression") return false;
  const callee = node.callee;
  if (callee?.type !== "MemberExpression" || callee.computed || !METHODS.has(callee.property?.name)) return false;
  return isQueryClient(callee.object) || isTrpcOptions(node.arguments[0]);
}
