// Every fetching
// segment needs its own loading.tsx and error.tsx. A page fetches when it
// starts a query on the query client (`queryClient.query(...)`), or holds an
// `await` whose argument is a call expression; `await params` has an
// identifier argument and does not count.
import fs from "node:fs";
import path from "node:path";
import { startsQuery } from "./query-start.mjs";

const segmentHasLoadingAndErrorRule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Every fetching segment needs loading.tsx and error.tsx.",
    },
    messages: {
      missingLoading:
        "This fetching segment has no loading.tsx.",
      missingError:
        "This fetching segment has no error.tsx.",
    },
    schema: [],
  },
  create(context) {
    let fetches = false;

    return {
      AwaitExpression(node) {
        if (node.argument && node.argument.type === "CallExpression") {
          fetches = true;
        }
      },
      CallExpression(node) {
        if (startsQuery(node)) {
          fetches = true;
        }
      },
      "Program:exit"(node) {
        if (!fetches) return;
        const dir = path.dirname(context.filename);
        const hasLoading = fs.existsSync(path.join(dir, "loading.tsx"));
        const hasError = fs.existsSync(path.join(dir, "error.tsx"));
        if (!hasLoading) {
          context.report({ node, messageId: "missingLoading" });
        }
        if (!hasError) {
          context.report({ node, messageId: "missingError" });
        }
      },
    };
  },
};

export default segmentHasLoadingAndErrorRule;
