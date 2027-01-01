// The nstack rules that oxlint has no built-in rule for.
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"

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

// What the rules below share: reading calls, objects, JSX attributes and the code inside a node.
const FUNCTION_TYPES = new Set(["ArrowFunctionExpression", "FunctionExpression", "FunctionDeclaration"])
const isFunctionNode = (node) => FUNCTION_TYPES.has(node?.type)

// The name of a property, a method or a key, when it is written plainly: a.name, { name: ... }.
function keyName(node) {
  if (!node) return undefined
  if (node.type === "Identifier" || node.type === "JSXIdentifier") return node.name
  if (node.type === "Literal" && typeof node.value === "string") return node.value
  return undefined
}

// a.b(...) gives "b"; b(...) gives undefined.
const calledMethod = (call) =>
  call.callee.type === "MemberExpression" && !call.callee.computed ? keyName(call.callee.property) : undefined

// b(...) gives "b".
const calledFunction = (call) => (call.callee.type === "Identifier" ? call.callee.name : undefined)

// The identifier that a chain starts from: db.select().from(t) gives "db".
function rootName(node) {
  while (node) {
    if (node.type === "Identifier") return node.name
    if (node.type === "ThisExpression") return "this"
    if (node.type === "MemberExpression") node = node.object
    else if (node.type === "CallExpression") node = node.callee
    else if (node.type === "ChainExpression" || node.type === "TSNonNullExpression") node = node.expression
    else return undefined
  }
  return undefined
}

const property = (object, name) =>
  object?.type === "ObjectExpression"
    ? object.properties.find((p) => p.type === "Property" && !p.computed && keyName(p.key) === name)
    : undefined
const hasSpread = (object) => object.properties.some((p) => p.type === "SpreadElement")

const attribute = (element, name) =>
  element.attributes.find((a) => a.type === "JSXAttribute" && keyName(a.name) === name)
const hasSpreadAttribute = (element) => element.attributes.some((a) => a.type === "JSXSpreadAttribute")
const attributeExpression = (attr) =>
  attr?.value?.type === "JSXExpressionContainer" ? attr.value.expression : attr?.value
const elementName = (element) => keyName(element.name)

// Each node inside `node`, `node` first. With skipFunctions, the inside of a nested function is left out.
function walk(sourceCode, node, visit, skipFunctions = false) {
  const keys = sourceCode.visitorKeys
  const go = (current, root) => {
    if (!current || typeof current.type !== "string") return
    if (!root && skipFunctions && isFunctionNode(current)) return
    visit(current)
    for (const key of keys[current.type] ?? []) {
      const child = current[key]
      if (Array.isArray(child)) for (const item of child) go(item, false)
      else go(child, false)
    }
  }
  go(node, true)
}

function some(sourceCode, node, test, skipFunctions = false) {
  let found = false
  walk(sourceCode, node, (n) => {
    if (!found && test(n)) found = true
  }, skipFunctions)
  return found
}

function* ancestors(node) {
  for (let current = node.parent; current; current = current.parent) yield current
}

const nearestFunction = (node) => {
  for (const a of ancestors(node)) if (isFunctionNode(a)) return a
  return undefined
}

// The functions of a file by name, `function a() {}` and `const a = () => {}`, to follow onPress={submit}.
function namedFunctions(sourceCode) {
  const byName = new Map()
  walk(sourceCode, sourceCode.ast, (node) => {
    if (node.type === "FunctionDeclaration" && node.id) byName.set(node.id.name, node)
    if (node.type === "VariableDeclarator" && node.id.type === "Identifier" && isFunctionNode(node.init)) {
      byName.set(node.id.name, node.init)
    }
  })
  return byName
}

// The value of each `const name = value` of a file, to follow a name to what it holds.
function constValues(sourceCode) {
  const byName = new Map()
  walk(sourceCode, sourceCode.ast, (node) => {
    if (node.type === "VariableDeclaration" && node.kind === "const") {
      for (const d of node.declarations) if (d.id.type === "Identifier" && d.init) byName.set(d.id.name, d.init)
    }
  })
  return byName
}

// The function that a JSX handler runs: written inline, or a function of the file named there.
function handlerFunction(expression, functions) {
  if (isFunctionNode(expression)) return expression
  if (expression?.type === "Identifier") return functions().get(expression.name)
  return undefined
}

// `name` as an identifier or a property: isPending, add.isPending.
const isName = (node, name) =>
  (node.type === "Identifier" && node.name === name) ||
  (node.type === "MemberExpression" && !node.computed && keyName(node.property) === name)

const lazy = (make) => {
  let value
  return () => (value ??= make())
}

// The functions of the feature's repo.ts that write: their body inserts, updates or deletes.
const writesCache = new Map()
function repoWrites(filename) {
  const file = join(dirname(filename), "repo.ts")
  let text
  try {
    text = readFileSync(file, "utf8")
  } catch {
    return new Set()
  }
  const cached = writesCache.get(file)
  if (cached?.text === text) return cached.writes
  const writes = new Set()
  const parts = text.split(/export\s+(?:async\s+)?function\s+([\w$]+)/)
  for (let i = 1; i < parts.length; i += 2) {
    if (/\.\s*(insert|update|delete)\s*\(/.test(parts[i + 1])) writes.add(parts[i])
  }
  writesCache.set(file, { text, writes })
  return writes
}

// A function given to db.transaction(...): its tx is the database inside.
const isTransactionCallback = (node) =>
  isFunctionNode(node) &&
  node.parent?.type === "CallExpression" &&
  node.parent.arguments[0] === node &&
  calledMethod(node.parent) === "transaction"

// The names under which a file imports the functions of its feature's repo.ts.
function repoImports() {
  const names = new Map()
  const namespaces = new Set()
  const visitor = {
    ImportDeclaration(node) {
      if (node.source.value !== "./repo" || node.importKind === "type") return
      for (const s of node.specifiers) {
        if (s.type === "ImportSpecifier" && s.importKind !== "type") names.set(s.local.name, keyName(s.imported))
        if (s.type === "ImportNamespaceSpecifier") namespaces.add(s.local.name)
      }
    },
  }
  // The repo function that a call runs, by its name in repo.ts.
  const repoFunction = (call) => {
    const fn = calledFunction(call)
    if (fn) return names.get(fn)
    const owner = call.callee.type === "MemberExpression" ? call.callee.object : undefined
    if (owner?.type === "Identifier" && namespaces.has(owner.name)) return calledMethod(call)
    return undefined
  }
  return { visitor, repoFunction }
}

// Writes that belong together run in one transaction, so a failed write rolls back the others.
const transactionWrites = {
  meta: {
    type: "problem",
    messages: {
      noTransaction:
        "Run these writes in one db.transaction(async (tx) => { ... }) and pass tx to each repo function, so a failure rolls back each write.",
    },
    schema: [],
  },
  create(context) {
    const writes = repoWrites(context.filename)
    const { visitor, repoFunction } = repoImports()
    // For each service function, its awaited repo writes outside a transaction.
    const byFunction = new Map()
    return {
      ...visitor,
      AwaitExpression(node) {
        const call = node.argument
        if (call?.type !== "CallExpression" || !writes.has(repoFunction(call))) return
        let outer
        for (const a of ancestors(node)) {
          if (isTransactionCallback(a)) return
          if (isFunctionNode(a)) outer = a
        }
        if (!outer) return
        byFunction.set(outer, [...(byFunction.get(outer) ?? []), node])
      },
      "Program:exit"() {
        for (const awaited of byFunction.values()) {
          if (awaited.length >= 2) context.report({ node: awaited[1], messageId: "noTransaction" })
        }
      },
    }
  },
}

// Inside db.transaction(async (tx) => ...), a write on db runs outside the transaction.
const noDbInTransaction = {
  meta: {
    type: "problem",
    messages: {
      outerDb: "Use `tx` inside the transaction, not `{{name}}`: a write on `{{name}}` is not rolled back.",
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode
    return {
      CallExpression(node) {
        if (calledMethod(node) !== "transaction") return
        const owner = node.callee.object
        const callback = node.arguments[0]
        if (owner.type !== "Identifier" || !isFunctionNode(callback)) return
        walk(sourceCode, callback.body, (n) => {
          if (n.type !== "Identifier" || n.name !== owner.name) return
          const parent = n.parent
          if (parent.type === "MemberExpression" && parent.property === n && !parent.computed) return
          if (parent.type === "Property" && parent.key === n && !parent.computed && !parent.shorthand) return
          context.report({ node: n, messageId: "outerDb", data: { name: owner.name } })
        })
      },
    }
  },
}

const PER_ROW = new Set(["map", "flatMap", "forEach"])

// One query for many rows: a query inside a callback of .map runs once for each row.
const noQueryPerRow = {
  meta: {
    type: "problem",
    messages: {
      perRow:
        "Do not query once per row: read the rows in one query (inArray, a relational query with `with`), or write them with one values([...]).",
    },
    schema: [],
  },
  create(context) {
    const { visitor, repoFunction } = repoImports()
    // The outer call of a chain: db.select().from(t) is one query, not two.
    const isOuterCall = (call) =>
      !(call.parent?.type === "MemberExpression" && call.parent.object === call && call.parent.parent?.type === "CallExpression")
    const isQuery = (call) => repoFunction(call) !== undefined || (["db", "tx"].includes(rootName(call.callee)) && isOuterCall(call))
    return {
      ...visitor,
      CallExpression(node) {
        if (!isQuery(node)) return
        for (const a of ancestors(node)) {
          if (!isFunctionNode(a)) continue
          const call = a.parent
          if (call?.type === "CallExpression" && call.arguments.includes(a) && PER_ROW.has(calledMethod(call))) {
            context.report({ node, messageId: "perRow" })
            return
          }
        }
      },
    }
  },
}

// .offset skips or repeats rows when rows change: pages go by cursor.
const noOffset = {
  meta: {
    type: "problem",
    messages: {
      offset: "Page by cursor, not .offset: where(lt(table.id, cursor)), orderBy(desc(table.id)), limit(size + 1).",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (calledMethod(node) === "offset") context.report({ node, messageId: "offset" })
      },
    }
  },
}

// The formats that Zod checks by itself, found by the regex that a hand-written check uses.
const KNOWN_FORMATS = [
  ["email", (p) => p.includes("@")],
  ["url", (p) => /https?|:\\?\/\\?\//.test(p)],
  ["uuid", (p) => p.includes("{8}") && p.includes("{12}")],
  ["iso.datetime", (p) => /\{4\}-.*\{2\}-.*\{2\}.*T/.test(p)],
  ["iso.date", (p) => /\{4\}-.*\{2\}-.*\{2\}/.test(p)],
  ["e164", (p) => p.includes("\\+") && /\\d|\[0-9\]|\[1-9\]/.test(p)],
]

function regexSource(node) {
  if (node?.type === "Literal" && node.regex) return node.regex.pattern
  const isRegExp = (node?.type === "NewExpression" || node?.type === "CallExpression") && node.callee.type === "Identifier" && node.callee.name === "RegExp"
  const first = isRegExp ? node.arguments[0] : undefined
  return first?.type === "Literal" && typeof first.value === "string" ? first.value : undefined
}

// z.string().regex(...) for a format that Zod already has.
const noFormatRegex = {
  meta: {
    type: "suggestion",
    messages: {
      format: "Use z.{{format}}() for this format, not z.string().regex(...).",
    },
    schema: [],
  },
  create(context) {
    const isZodString = (node) =>
      node.type === "CallExpression" && calledMethod(node) === "string" && rootName(node.callee) === "z"
    return {
      CallExpression(node) {
        if (calledMethod(node) !== "regex") return
        let chain = node.callee.object
        let fromString = false
        while (chain?.type === "CallExpression") {
          if (isZodString(chain)) fromString = true
          chain = chain.callee.type === "MemberExpression" ? chain.callee.object : undefined
        }
        const source = regexSource(node.arguments[0])
        if (!fromString || source === undefined) return
        const known = KNOWN_FORMATS.find(([, test]) => test(source))
        if (known) context.report({ node, messageId: "format", data: { format: known[0] } })
      },
    }
  },
}

// sql.raw puts its text in the SQL as it is: input in it is an injection.
const noRawSqlInput = {
  meta: {
    type: "problem",
    messages: {
      raw: "Do not build sql.raw from values: write sql`... ${value}` so each value is a parameter, or use the query builder.",
    },
    schema: [],
  },
  create(context) {
    const consts = lazy(() => constValues(context.sourceCode))
    const isStatic = (node, seen = 0) => {
      if (node?.type === "Literal" && typeof node.value === "string") return true
      if (node?.type === "TemplateLiteral") return node.expressions.length === 0
      if (node?.type === "Identifier" && seen < 3) return isStatic(consts().get(node.name), seen + 1)
      return false
    }
    return {
      CallExpression(node) {
        const callee = node.callee
        const isRaw = callee.type === "MemberExpression" && keyName(callee.property) === "raw" && callee.object.type === "Identifier" && callee.object.name === "sql"
        if (isRaw && !isStatic(node.arguments[0])) context.report({ node, messageId: "raw" })
      },
    }
  },
}

// Style keys whose number is not a size: a ratio, an order or a weight of the flex layout.
const UNITLESS = new Set([
  "flex",
  "flexGrow",
  "flexShrink",
  "opacity",
  "zIndex",
  "aspectRatio",
  "scale",
  "scaleX",
  "scaleY",
  "shadowOpacity",
  "elevation",
])
const CSS_COLORS = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood " +
    "cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray " +
    "darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen " +
    "darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue " +
    "firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew " +
    "hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan " +
    "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray " +
    "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue " +
    "mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred " +
    "midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid " +
    "palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple " +
    "rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue " +
    "slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white " +
    "whitesmoke yellow yellowgreen"
  ).split(" "),
)
const isColor = (text) =>
  /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(text) ||
  /^(rgba?|hsla?|hwb)\(/i.test(text) ||
  CSS_COLORS.has(text.toLowerCase())

// The steps of the space and the radius scale of an app, from its src/theme.ts: name to number.
const scalesByTheme = new Map()
function scalesOf(filename) {
  const at = filename.lastIndexOf("/src/")
  if (at === -1) return undefined
  const file = join(filename.slice(0, at), "src", "theme.ts")
  if (!scalesByTheme.has(file)) {
    let text = ""
    try {
      text = readFileSync(file, "utf8")
    } catch {
      // No theme file: no scale, and the rule checks raw values only.
    }
    const scale = (name) => {
      const body = new RegExp(`export const ${name} = \\{([^}]*)\\}`).exec(text)?.[1] ?? ""
      return new Map([...body.matchAll(/["']?([\w.-]+)["']?\s*:\s*(-?[\d.]+)/g)].map(([, step, value]) => [step, Number(value)]))
    }
    scalesByTheme.set(file, { space: scale("space"), radius: scale("radius") })
  }
  return scalesByTheme.get(file)
}

// The number of an expression made only of steps and numbers (`space["a"] + radius["b"]`), or
// undefined when a part of it is another thing.
function stepsValue(node, scales) {
  if (node.type === "Literal" && typeof node.value === "number") return node.value
  if (node.type === "UnaryExpression" && node.operator === "-") {
    const value = stepsValue(node.argument, scales)
    return value === undefined ? undefined : -value
  }
  if (node.type === "MemberExpression") return node.object.type === "Identifier" ? scales[node.object.name]?.get(keyName(node.property)) : undefined
  if (node.type !== "BinaryExpression") return undefined
  const [left, right] = [stepsValue(node.left, scales), stepsValue(node.right, scales)]
  if (left === undefined || right === undefined) return undefined
  return { "+": left + right, "-": left - right, "*": left * right, "/": left / right }[node.operator]
}

// The style keys that take a step of each scale. A width or a height is not a space.
const SCALE_KEYS = { space: /^(padding|margin)|[gG]ap$/, radius: /Radius$/ }

// Each color, size, radius and font of a style comes from src/theme.ts, and each space and radius
// is one step of its own scale: not a sum of steps, and not a step of the other scale. A value
// above the largest step is free room. A smaller value gets the nearest step, and of two steps at
// one distance the smaller: the rule that the design audit has for a board.
const themeValues = {
  meta: {
    type: "suggestion",
    fixable: "code",
    messages: {
      raw: "Take `{{key}}` from src/theme.ts (colors, space, radius, type), not a raw value.",
      step: "`{{key}}` is {{value}}: use one step of the {{scale}} scale. The nearest is {{step}}.",
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode
    const scales = scalesOf(context.filename) ?? {}
    // The one step that corrects a value which is not one step of the scale of its key, as
    // { value, scale, step, text }, or undefined for no fault.
    const oneStep = (key, value) => {
      const name = Object.keys(SCALE_KEYS).find((each) => SCALE_KEYS[each].test(key))
      const scale = scales[name]
      const bare = value.type === "UnaryExpression" ? value.argument : value
      if (!scale?.size || !["MemberExpression", "BinaryExpression"].includes(bare.type)) return undefined
      if (bare.type === "MemberExpression" && bare.object.name === name) return undefined
      const sum = stepsValue(value, scales)
      if (sum === undefined) return undefined
      const size = Math.round(Math.abs(sum) * 100) / 100
      if (size > Math.max(...scale.values())) return undefined
      const [step, near] = [...scale].reduce((best, each) => (Math.abs(each[1] - size) < Math.abs(best[1] - size) ? each : best), ["0", 0])
      return { value: sum, scale: name, step, text: near === 0 ? "0" : `${sum < 0 ? "-" : ""}${name}["${step}"]` }
    }
    const isRawValue = (key, value) => {
      if (value.type === "UnaryExpression" && value.operator === "-") value = value.argument
      if (value.type !== "Literal") return false
      if (typeof value.value === "number") return value.value !== 0 && !UNITLESS.has(key)
      return typeof value.value === "string" && isColor(value.value)
    }
    return {
      CallExpression(node) {
        const callee = node.callee
        const isCreate = callee.type === "MemberExpression" && keyName(callee.property) === "create" && rootName(callee) === "StyleSheet"
        if (!isCreate || !node.arguments[0]) return
        walk(sourceCode, node.arguments[0], (n) => {
          if (n.type !== "Property" || n.computed) return
          const key = keyName(n.key)
          if (key && isRawValue(key, n.value)) context.report({ node: n.value, messageId: "raw", data: { key } })
          const one = key ? oneStep(key, n.value) : undefined
          if (one) {
            context.report({ node: n.value, messageId: "step", data: { key, value: one.value, scale: one.scale, step: one.step }, fix: (fixer) => fixer.replaceText(n.value, one.text) })
          }
        })
      },
    }
  },
}

// onSuccess returns the invalidation, so isPending stays true until the screen has fresh data.
const returnedInvalidation = {
  meta: {
    type: "problem",
    messages: {
      notReturned:
        "Return the invalidation from {{name}}: `{{name}}: () => queryClient.invalidateQueries(...)`, so isPending stays true until the data is fresh.",
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode
    return {
      Property(node) {
        const name = keyName(node.key)
        if (node.computed || (name !== "onSuccess" && name !== "onSettled")) return
        const fn = node.value
        if (!isFunctionNode(fn) || fn.body.type !== "BlockStatement") return
        walk(sourceCode, fn.body, (n) => {
          if (n.type !== "ExpressionStatement") return
          let expression = n.expression
          if (expression.type === "UnaryExpression" && expression.operator === "void") expression = expression.argument
          if (expression.type === "CallExpression" && calledMethod(expression) === "invalidateQueries") {
            context.report({ node: expression, messageId: "notReturned", data: { name } })
          }
        }, true)
      },
    }
  },
}

// An optimistic update cancels the queries first: a refetch that lands later overwrites it.
const cancelBeforeOptimistic = {
  meta: {
    type: "problem",
    messages: {
      noCancel: "Call `await queryClient.cancelQueries({ queryKey })` before setQueryData in onMutate, so a refetch does not overwrite the update.",
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode
    return {
      Property(node) {
        if (node.computed || keyName(node.key) !== "onMutate" || !isFunctionNode(node.value)) return
        const sets = []
        const cancels = []
        walk(sourceCode, node.value.body, (n) => {
          if (n.type !== "CallExpression") return
          if (calledMethod(n) === "setQueryData") sets.push(n)
          if (calledMethod(n) === "cancelQueries") cancels.push(n)
        })
        for (const set of sets) {
          if (!cancels.some((cancel) => cancel.range[0] < set.range[0])) context.report({ node: set, messageId: "noCancel" })
        }
      },
    }
  },
}

// An infinite query runs one fetch at a time: onEndReached checks hasNextPage and isFetching first.
const guardedLoadMore = {
  meta: {
    type: "problem",
    messages: {
      unguarded: "Call fetchNextPage only when `hasNextPage && !isFetching`: onEndReached={() => { if (list.hasNextPage && !list.isFetching) void list.fetchNextPage() }}.",
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode
    const functions = lazy(() => namedFunctions(sourceCode))
    return {
      JSXAttribute(node) {
        if (keyName(node.name) !== "onEndReached") return
        const expression = attributeExpression(node)
        if (expression && isName(expression, "fetchNextPage")) return context.report({ node, messageId: "unguarded" })
        const fn = handlerFunction(expression, functions)
        if (!fn) return
        const fetches = some(sourceCode, fn.body, (n) => n.type === "CallExpression" && (calledMethod(n) === "fetchNextPage" || calledFunction(n) === "fetchNextPage"))
        const guarded = ["hasNextPage", "isFetching"].every((name) => some(sourceCode, fn.body, (n) => isName(n, name)))
        if (fetches && !guarded) context.report({ node, messageId: "unguarded" })
      },
    }
  },
}

// FlashList v2: each row has a key, and estimatedItemSize is gone.
const flashListProps = {
  meta: {
    type: "problem",
    messages: {
      noKey: "Give FlashList a keyExtractor, such as keyExtractor={(item) => String(item.id)}.",
      estimated: "Remove estimatedItemSize: FlashList v2 does not use it.",
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (elementName(node) !== "FlashList") return
        const estimated = attribute(node, "estimatedItemSize")
        if (estimated) context.report({ node: estimated, messageId: "estimated" })
        if (!attribute(node, "keyExtractor") && !hasSpreadAttribute(node)) context.report({ node, messageId: "noKey" })
      },
    }
  },
}

// Mutations run in parallel: the control that starts a write is disabled while it is pending.
const noDoubleSubmit = {
  meta: {
    type: "problem",
    messages: {
      enabled: "Disable this control while the write runs: disabled={mutation.isPending}, so a double tap does not send two writes.",
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode
    const functions = lazy(() => namedFunctions(sourceCode))
    const consts = lazy(() => constValues(sourceCode))
    // isPending in the expression, or in the value of a const that it names.
    const readsPending = (expression) =>
      some(sourceCode, expression, (n) => {
        if (isName(n, "isPending")) return true
        const value = n.type === "Identifier" ? consts().get(n.name) : undefined
        return Boolean(value && !isFunctionNode(value) && some(sourceCode, value, (m) => isName(m, "isPending")))
      })
    return {
      JSXOpeningElement(node) {
        const fn = handlerFunction(attributeExpression(attribute(node, "onPress")), functions)
        if (!fn) return
        const writes = some(sourceCode, fn.body, (n) => n.type === "CallExpression" && ["mutate", "mutateAsync"].includes(calledMethod(n)))
        if (!writes) return
        const disabled = attributeExpression(attribute(node, "disabled"))
        if (!disabled || !readsPending(disabled)) context.report({ node, messageId: "enabled" })
      },
    }
  },
}

// A screen reader names a Pressable by its role.
const pressableRole = {
  meta: {
    type: "problem",
    messages: {
      noRole: "Give this Pressable a role, such as role=\"button\", so a screen reader announces it.",
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (elementName(node) !== "Pressable" || !attribute(node, "onPress")) return
        if (!attribute(node, "role") && !hasSpreadAttribute(node)) context.report({ node, messageId: "noRole" })
      },
    }
  },
}

const isLayoutKey = (key) => ["width", "height", "top", "left"].includes(key) || /^(margin|padding)/.test(key)

// Animate transform, opacity and colors: a layout property runs layout on every frame.
const animateTransforms = {
  meta: {
    type: "problem",
    messages: {
      layout: "Do not animate `{{key}}`: it runs layout on every frame. Animate transform (translate, scale) or opacity.",
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode
    const report = (node, key) => context.report({ node, messageId: "layout", data: { key } })
    const checkObject = (object) => {
      for (const p of object.properties) {
        const key = p.type === "Property" && !p.computed ? keyName(p.key) : undefined
        if (key && isLayoutKey(key)) report(p, key)
      }
    }
    return {
      CallExpression(node) {
        const worklet = node.arguments[0]
        if (calledFunction(node) !== "useAnimatedStyle" || !isFunctionNode(worklet)) return
        if (worklet.body.type === "ObjectExpression") return checkObject(worklet.body)
        walk(sourceCode, worklet.body, (n) => {
          if (n.type === "ReturnStatement" && n.argument?.type === "ObjectExpression") checkObject(n.argument)
        }, true)
      },
      Property(node) {
        if (node.computed || keyName(node.key) !== "transitionProperty") return
        const values = node.value.type === "ArrayExpression" ? node.value.elements : [node.value]
        for (const value of values) {
          if (value?.type === "Literal" && typeof value.value === "string" && isLayoutKey(value.value)) report(value, value.value)
        }
      },
    }
  },
}

// Reading sharedValue.value in render blocks the JS thread: a worklet or a handler reads it.
const noSharedValueInRender = {
  meta: {
    type: "problem",
    messages: {
      render: "Do not read `{{name}}.value` in render: read it in a worklet (useAnimatedStyle, useDerivedValue) or a handler.",
    },
    schema: [],
  },
  create(context) {
    // Each shared value, by its name, with the component that made it.
    const shared = new Map()
    return {
      VariableDeclarator(node) {
        if (node.id.type === "Identifier" && node.init?.type === "CallExpression" && calledFunction(node.init) === "useSharedValue") {
          shared.set(node.id.name, nearestFunction(node))
        }
      },
      MemberExpression(node) {
        if (node.computed || keyName(node.property) !== "value" || node.object.type !== "Identifier") return
        const component = shared.get(node.object.name)
        if (!component || nearestFunction(node) !== component) return
        const parent = node.parent
        if (parent.type === "AssignmentExpression" && parent.left === node) return
        if (parent.type === "UpdateExpression") return
        context.report({ node, messageId: "render", data: { name: node.object.name } })
      },
    }
  },
}

// A layout animation built inside JSX is built again on each render.
const staticAnimationBuilder = {
  meta: {
    type: "suggestion",
    messages: {
      inline: "Build this animation outside the component, `const enter = FadeIn.duration(150)`, and pass `{{name}}={enter}`.",
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode
    const reanimated = new Set()
    return {
      ImportDeclaration(node) {
        if (node.source.value !== "react-native-reanimated") return
        for (const s of node.specifiers) reanimated.add(s.local.name)
      },
      JSXAttribute(node) {
        const name = keyName(node.name)
        if (!["entering", "exiting", "layout"].includes(name)) return
        const expression = attributeExpression(node)
        if (!expression) return
        const built = some(sourceCode, expression, (n) =>
          (n.type === "CallExpression" || n.type === "NewExpression") && reanimated.has(rootName(n.callee)), true)
        if (built) context.report({ node, messageId: "inline", data: { name } })
      },
    }
  },
}

// A sheet on Android shows no header, and takes at most 3 detents, in ascending order.
const sheetOptions = {
  meta: {
    type: "problem",
    messages: {
      header: "A formSheet shows no header on Android: remove `{{key}}` and put the title in the screen.",
      unsorted: "Put sheetAllowedDetents in ascending order.",
      tooMany: "Give sheetAllowedDetents at most 3 detents: Android takes no more.",
    },
    schema: [],
  },
  create(context) {
    return {
      ObjectExpression(node) {
        const presentation = property(node, "presentation")
        if (presentation?.value.type === "Literal" && presentation.value.value === "formSheet") {
          for (const p of node.properties) {
            const key = p.type === "Property" && !p.computed ? keyName(p.key) : undefined
            if (!key?.startsWith("header")) continue
            if (key === "headerShown" && p.value.type === "Literal" && p.value.value === false) continue
            context.report({ node: p, messageId: "header", data: { key } })
          }
        }
        const detents = property(node, "sheetAllowedDetents")?.value
        if (detents?.type !== "ArrayExpression") return
        if (detents.elements.length > 3) context.report({ node: detents, messageId: "tooMany" })
        const numbers = detents.elements.map((e) => (e?.type === "Literal" && typeof e.value === "number" ? e.value : undefined))
        if (numbers.some((n, i) => i > 0 && n !== undefined && numbers[i - 1] !== undefined && n <= numbers[i - 1])) {
          context.report({ node: detents, messageId: "unsorted" })
        }
      },
    }
  },
}

// agentsMiddleware checks a WebSocket with onBeforeConnect and an HTTP request with onBeforeRequest.
const checkedAgent = {
  meta: {
    type: "problem",
    messages: {
      missing: "Set `{{hook}}` in agentsMiddleware({ options }): without it, that kind of request reaches the agent unchecked.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (calledFunction(node) !== "agentsMiddleware") return
        const config = node.arguments[0]
        if (config && config.type !== "ObjectExpression") return
        const options = property(config, "options")?.value
        if (options && (options.type !== "ObjectExpression" || hasSpread(options))) return
        for (const hook of ["onBeforeConnect", "onBeforeRequest"]) {
          if (!property(options, hook)) context.report({ node, messageId: "missing", data: { hook } })
        }
      },
    }
  },
}

// A model with tools and no stop condition can call tools without end.
const stopWhen = {
  meta: {
    type: "problem",
    messages: {
      endless: "Set `stopWhen: isStepCount(n)` when streamText has tools, so the tool loop ends.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const options = node.arguments[0]
        if (calledFunction(node) !== "streamText" || options?.type !== "ObjectExpression" || hasSpread(options)) return
        if (property(options, "tools") && !property(options, "stopWhen")) context.report({ node, messageId: "endless" })
      },
    }
  },
}

// What reaches the model is pruned by pruneMessages; .slice(-n) can cut a tool call from its result.
const prunedHistory = {
  meta: {
    type: "problem",
    messages: {
      unpruned: "Pass `messages: pruneMessages({ messages, toolCalls: \"before-last-2-messages\" })` to streamText.",
      sliced: "Do not cut messages with .slice(-n): it can cut a tool call from its result. Use pruneMessages.",
    },
    schema: [],
  },
  create(context) {
    const consts = lazy(() => constValues(context.sourceCode))
    const isPruned = (node, seen = 0) => {
      if (node?.type === "AwaitExpression") return isPruned(node.argument, seen)
      if (node?.type === "CallExpression") return calledFunction(node) === "pruneMessages"
      if (node?.type === "Identifier" && seen < 3) return isPruned(consts().get(node.name), seen + 1)
      return false
    }
    const isMessages = (node) => {
      const name = node.type === "MemberExpression" && !node.computed ? keyName(node.property) : node.type === "Identifier" ? node.name : undefined
      return Boolean(name && /messages$/i.test(name))
    }
    return {
      CallExpression(node) {
        if (calledFunction(node) === "streamText") {
          const messages = property(node.arguments[0], "messages")
          if (messages && !isPruned(messages.value)) context.report({ node: messages, messageId: "unpruned" })
          return
        }
        const first = node.arguments[0]
        const negative = first?.type === "UnaryExpression" && first.operator === "-"
        if (calledMethod(node) === "slice" && negative && isMessages(node.callee.object)) {
          context.report({ node, messageId: "sliced" })
        }
      },
    }
  },
}

// useAgent's default host is window.location.host, which does not exist in the app.
const agentHost = {
  meta: {
    type: "problem",
    messages: {
      noHost: "Pass `host` (the Worker's host) to useAgent: the default, window.location.host, does not exist in the app.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (calledFunction(node) !== "useAgent") return
        const options = node.arguments[0]
        if (options && (options.type !== "ObjectExpression" || hasSpread(options))) return
        if (!property(options, "host")) context.report({ node, messageId: "noHost" })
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
    "transaction-writes": transactionWrites,
    "no-db-in-transaction": noDbInTransaction,
    "no-query-per-row": noQueryPerRow,
    "no-offset": noOffset,
    "no-format-regex": noFormatRegex,
    "no-raw-sql-input": noRawSqlInput,
    "theme-values": themeValues,
    "returned-invalidation": returnedInvalidation,
    "cancel-before-optimistic": cancelBeforeOptimistic,
    "guarded-load-more": guardedLoadMore,
    "flashlist-props": flashListProps,
    "no-double-submit": noDoubleSubmit,
    "pressable-role": pressableRole,
    "animate-transforms": animateTransforms,
    "no-shared-value-in-render": noSharedValueInRender,
    "static-animation-builder": staticAnimationBuilder,
    "sheet-options": sheetOptions,
    "checked-agent": checkedAgent,
    "stop-when": stopWhen,
    "pruned-history": prunedHistory,
    "agent-host": agentHost,
  },
}
