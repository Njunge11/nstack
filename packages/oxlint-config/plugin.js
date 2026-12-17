// The nstack rules that oxlint has no built-in rule for.

// A service or repo function that is not wrapped in traced(...) leaves no span: its time,
// input, output and error are missing from the trace.
const tracedExports = {
  meta: {
    type: "problem",
    messages: {
      untraced:
        "Export the functions of a service or a repo from traced(\"<feature>.<layer>\", { ... }), so each one is a span.",
    },
    schema: [],
  },
  create(context) {
    const report = (node) => context.report({ node, messageId: "untraced" })
    const isFunction = (node) =>
      node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression"
    const isTraced = (node) =>
      node?.type === "CallExpression" && node.callee.type === "Identifier" && node.callee.name === "traced"
    return {
      ExportDefaultDeclaration: report,
      ExportAllDeclaration(node) {
        if (node.exportKind !== "type") report(node)
      },
      ExportNamedDeclaration(node) {
        if (node.exportKind === "type") return
        const declaration = node.declaration
        // export { a } or export { a } from "./x": only a type may go out this way.
        if (!declaration) {
          if (node.specifiers.some((s) => s.exportKind !== "type")) report(node)
          return
        }
        if (declaration.type === "FunctionDeclaration" || declaration.type === "ClassDeclaration") {
          report(declaration)
          return
        }
        if (declaration.type !== "VariableDeclaration") return
        for (const declarator of declaration.declarations) {
          if (isTraced(declarator.init)) continue
          if (isFunction(declarator.init) || declarator.id.type !== "Identifier") report(declarator)
        }
      },
    }
  },
}

// A type of data written by hand drifts from the table. Data types come from schema.ts (the
// tables) and input.ts (the Zod input rules), and every other file derives its types from them.
const derivedTypes = {
  meta: {
    type: "problem",
    messages: {
      handWritten:
        "Derive this type from schema.ts or input.ts (typeof table.$inferSelect, z.infer<typeof input>, Pick<...>); do not write it by hand.",
    },
    schema: [],
  },
  create(context) {
    const report = (node) => context.report({ node, messageId: "handWritten" })
    return { TSInterfaceDeclaration: report, TSTypeLiteral: report }
  },
}

// The parts of a request that a route could read around its Zod rules.
const RAW_INPUT = new Set([
  "json",
  "text",
  "formData",
  "parseBody",
  "arrayBuffer",
  "blob",
  "query",
  "queries",
  "param",
])

// A route reads its input only from c.req.valid(...), which exists only after validate(...).
const validatedInput = {
  meta: {
    type: "problem",
    messages: {
      raw: "Read the input with c.req.valid(...) after validate(\"{{target}}\", schema), so it is checked against its Zod rules.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const callee = node.callee
        if (callee.type !== "MemberExpression" || callee.property.type !== "Identifier") return
        const owner = callee.object
        const isReq =
          owner.type === "MemberExpression" &&
          owner.property.type === "Identifier" &&
          owner.property.name === "req"
        if (isReq && RAW_INPUT.has(callee.property.name)) {
          context.report({ node, messageId: "raw", data: { target: callee.property.name } })
        }
      },
    }
  },
}

// A route never catches: onError turns every error into a problem, and the span records it.
const noCatch = {
  meta: {
    type: "problem",
    messages: {
      caught: "Do not catch in a route: throw, and onError answers with a problem.",
    },
    schema: [],
  },
  create(context) {
    return {
      CatchClause(node) {
        context.report({ node, messageId: "caught" })
      },
      CallExpression(node) {
        const callee = node.callee
        if (
          callee.type === "MemberExpression" &&
          callee.property.type === "Identifier" &&
          callee.property.name === "catch"
        ) {
          context.report({ node, messageId: "caught" })
        }
      },
    }
  },
}

// data.ts reads each answer through call(...), which turns an error answer into a ProblemError.
const checkedResponse = {
  meta: {
    type: "problem",
    messages: {
      unchecked: "Read the answer with call(api....), which throws a ProblemError when it is not ok.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const callee = node.callee
        if (
          callee.type === "MemberExpression" &&
          callee.property.type === "Identifier" &&
          callee.property.name === "json"
        ) {
          context.report({ node, messageId: "unchecked" })
        }
      },
    }
  },
}

export default {
  meta: { name: "nstack" },
  rules: {
    "traced-exports": tracedExports,
    "derived-types": derivedTypes,
    "validated-input": validatedInput,
    "no-catch": noCatch,
    "checked-response": checkedResponse,
  },
}
