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

export default {
  meta: { name: "nstack" },
  rules: { "traced-exports": tracedExports, "derived-types": derivedTypes },
}
