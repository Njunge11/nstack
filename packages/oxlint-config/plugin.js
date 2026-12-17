// The nstack rules that oxlint has no built-in rule for.

// A service or repo function that is not one span(...) leaves no span: its time, input, output
// and error are missing from the trace. The name and the inputs are checked too, so they cannot drift.
const tracedExports = {
  meta: {
    type: "problem",
    messages: {
      notFunction:
        "Export each service or repo function as `export async function name(...) { return span(...) }`, so it is a span.",
      notSpanned:
        "Write the body as one `return span(\"{{name}}\", { ...each parameter }, async () => { ... })`, so the function is a span.",
      wrongName: "Name the span \"{{name}}\": <feature>.<layer>.<function>.",
      missingInput: "Put the parameter `{{name}}` in the inputs of the span, so the trace shows it.",
      unknownInput: "The inputs of the span are the parameters of the function, by their names: `{{name}}` is not one.",
      unnamedParam: "Give each parameter a name, with no destructuring, so the span can record it.",
    },
    schema: [],
  },
  create(context) {
    // src/features/<feature>/<layer>.ts
    const parts = context.filename.split(/[\\/]/)
    const feature = parts.at(-2)
    const layer = parts.at(-1).replace(/\.[^.]+$/, "")
    const isFunction = (node) =>
      node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression"
    const report = (node, messageId, name) => context.report({ node, messageId, data: { name } })

    function paramName(param) {
      const named = param.type === "AssignmentPattern" ? param.left : param
      return named.type === "Identifier" ? named.name : undefined
    }

    function checkFunction(fn) {
      const name = `${feature}.${layer}.${fn.id.name}`
      const statements = fn.body.body
      const call = statements.length === 1 && statements[0].type === "ReturnStatement" ? statements[0].argument : undefined
      const [label, inputs, work] = call?.type === "CallExpression" ? call.arguments : []
      const isSpan =
        call?.type === "CallExpression" &&
        call.callee.type === "Identifier" &&
        call.callee.name === "span" &&
        call.arguments.length === 3 &&
        label.type === "Literal" &&
        inputs.type === "ObjectExpression" &&
        isFunction(work)
      if (!isSpan) return report(fn, "notSpanned", name)
      if (label.value !== name) report(label, "wrongName", name)

      const params = []
      for (const param of fn.params) {
        const named = paramName(param)
        if (named) params.push(named)
        else report(param, "unnamedParam")
      }
      const keys = new Set()
      for (const property of inputs.properties) {
        const key = property.type === "Property" && !property.computed && property.key.type === "Identifier" ? property.key.name : undefined
        const ownValue = property.value?.type === "Identifier" && property.value.name === key
        if (key && ownValue && params.includes(key)) keys.add(key)
        else report(property, "unknownInput", key ?? "...")
      }
      for (const param of params) if (!keys.has(param)) report(inputs, "missingInput", param)
    }

    return {
      ExportDefaultDeclaration: (node) => report(node, "notFunction"),
      ExportAllDeclaration(node) {
        if (node.exportKind !== "type") report(node, "notFunction")
      },
      ExportNamedDeclaration(node) {
        if (node.exportKind === "type") return
        const declaration = node.declaration
        // export { a } or export { a } from "./x": only a type may go out this way.
        if (!declaration) {
          if (node.specifiers.some((s) => s.exportKind !== "type")) report(node, "notFunction")
          return
        }
        if (declaration.type === "FunctionDeclaration") return checkFunction(declaration)
        if (declaration.type === "ClassDeclaration") return report(declaration, "notFunction")
        if (declaration.type !== "VariableDeclaration") return
        for (const declarator of declaration.declarations) {
          if (isFunction(declarator.init) || declarator.id.type !== "Identifier") report(declarator, "notFunction")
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
      raw: "Read the input with c.req.valid(...) after zValidator(\"{{target}}\", schema, rejectInvalid), so it is checked against its Zod rules.",
      hook: "Pass rejectInvalid as the third argument of zValidator, so a bad input is a 422 problem: zValidator(\"json\", schema, rejectInvalid).",
      otherValidator: "Check input with zValidator(target, schema, rejectInvalid) from @hono/zod-validator only.",
    },
    schema: [],
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        if (node.source.value === "hono/validator" || node.source.value === "@hono/standard-validator") {
          context.report({ node, messageId: "otherValidator" })
        }
      },
      CallExpression(node) {
        const callee = node.callee
        if (callee.type === "Identifier" && callee.name === "zValidator") {
          const hook = node.arguments[2]
          if (hook?.type !== "Identifier" || hook.name !== "rejectInvalid") context.report({ node, messageId: "hook" })
          return
        }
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

// Feature code is plain named functions: a function that builds and returns other functions
// hides its work and its inputs. A callback given to a call (.map, a route handler) is fine.
const noFunctionFactories = {
  meta: {
    type: "suggestion",
    messages: {
      returnsFunction: "Do not return a function: write a named function and call it.",
      returnsFunctions: "Do not return an object of functions: export each function by itself.",
    },
    schema: [],
  },
  create(context) {
    const isFunction = (node) =>
      node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression"
    // For each function being read, the names of the functions declared inside it.
    const scopes = []
    const declare = (name) => scopes.at(-1)?.add(name)
    const isInner = (node) => node?.type === "Identifier" && Boolean(scopes.at(-1)?.has(node.name))
    const enter = () => scopes.push(new Set())
    const exit = () => scopes.pop()

    function check(value) {
      if (!value) return
      if (isFunction(value) || isInner(value)) {
        context.report({ node: value, messageId: "returnsFunction" })
        return
      }
      if (value.type !== "ObjectExpression") return
      const hasFunction = value.properties.some(
        (p) => p.type === "Property" && (p.method || isFunction(p.value) || isInner(p.value)),
      )
      if (hasFunction) context.report({ node: value, messageId: "returnsFunctions" })
    }

    return {
      FunctionDeclaration(node) {
        if (node.id) declare(node.id.name)
        enter()
      },
      "FunctionDeclaration:exit": exit,
      FunctionExpression: enter,
      "FunctionExpression:exit": exit,
      ArrowFunctionExpression(node) {
        enter()
        if (node.expression) check(node.body)
      },
      "ArrowFunctionExpression:exit": exit,
      VariableDeclarator(node) {
        if (isFunction(node.init) && node.id.type === "Identifier") declare(node.id.name)
      },
      ReturnStatement(node) {
        check(node.argument)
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
    "no-function-factories": noFunctionFactories,
  },
}
