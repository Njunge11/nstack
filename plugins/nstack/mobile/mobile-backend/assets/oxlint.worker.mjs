// The lint rules of Worker code. This file is an oxlint JS plugin (its default export, the plugin `backend`),
// and its `config` is the part that `oxlint.config.mts` adds to the config of the project.
import { posix } from "node:path"

const DATABASE = "/^(db|.*[Rr]epo)$/"
const LOOPS = ":matches(ForStatement, ForOfStatement, ForInStatement, WhileStatement, DoWhileStatement)"
const FUNCTION = ":matches(ArrowFunctionExpression, FunctionExpression)"
const HTTP = /^(get|post|put|patch|delete)$/
const DISABLE = /(oxlint|eslint)-(disable|enable)|@ts-(ignore|expect-error|nocheck)|@effect-diagnostics/
const DATABASE_PACKAGES = new Set(["pg", "@effect/sql-pg", "drizzle-orm/effect-postgres", "drizzle-orm/node-postgres"])

const rule = (description, create) => ({ meta: { type: "problem", docs: { description } }, create })
// The path of the file from `src/`, for example `src/features/todos/db/todos.repo.ts`.
const path = (context) => context.filename.replace(/^.*\/src\//, "src/")
const inFile = (context, pattern) => pattern.test(path(context))
// The path of an import from `src/`, with no extension. A package keeps its name.
const resolve = (context, source) => {
  if (source.startsWith("@/")) return `src/${source.slice(2)}`
  return source.startsWith(".") ? posix.join(posix.dirname(path(context)), source) : source
}
// The kind of a source file, from its path.
const PLUMBING = new Set(["src/server/index.ts", "src/server/runtime.ts", "src/server/Db.ts", "src/server/auth.ts", "src/db/schema.ts", "src/db/auth-schema.ts"])
const kindOf = (context) => {
  const file = path(context)
  if (PLUMBING.has(file)) return { kind: "plumbing" }
  const feature = /^src\/features\/([a-z0-9-]+)\/(?:api\/\1\.(routes|service)|db\/\1\.(repo))\.ts$/.exec(file)
  if (feature) return { kind: feature[2] ?? feature[3], feature: feature[1] }
  const module = /^src\/server\/[a-z0-9-]+\/([A-Z][A-Za-z0-9]*)\.ts$/.exec(file)
  if (module) return { kind: "module", className: module[1] }
  return { kind: "other" }
}
const MODULE = /^src\/server\/[a-z0-9-]+\/[A-Z][A-Za-z0-9]*$/
// What each kind of file can import.
const CAN_IMPORT = {
  routes: (source, feature) => ["hono", "@hono/standard-validator", "effect", "src/server/runtime", `src/features/${feature}/api/${feature}.service`].includes(source),
  service: (source, feature) => ["effect", "src/db/schema", `src/features/${feature}/db/${feature}.repo`].includes(source) || MODULE.test(source),
  repo: (source) => ["effect", "drizzle-orm", "src/server/Db", "src/db/schema"].includes(source),
  module: (source) => source === "effect"
}
const CATCH_ALL = /^(catch|catchCause|catchCauseIf|catchCauseFilter|catchDefect|catchIf|catchFilter|catchEager|sandbox|ignore|ignoreCause|orElseSucceed|option|result|exit)$/
const isRun = (node) =>
  node?.type === "CallExpression" && node.callee.type === "MemberExpression" && node.callee.property?.name === "run" &&
  node.callee.object?.type === "MemberExpression" && node.callee.object.object?.name === "c" && node.callee.object.property?.name === "var"
const ancestors = (context, node) => context.sourceCode.getAncestors(node)
const isMember = (node, object, property) =>
  node?.type === "MemberExpression" && node.object?.name === object && node.property?.name === property
const isFunction = (node) => node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression"
// The first name of a chain: `db` in `db.select().from(t).pipe(x)`.
const rootName = (node) => {
  let current = node
  while (current) {
    if (current.type === "Identifier") return current.name
    if (current.type === "CallExpression") current = current.callee
    else if (current.type === "MemberExpression") current = current.object
    else return undefined
  }
  return undefined
}
const extendsContextService = (classNode) => {
  let current = classNode.superClass
  while (current?.type === "CallExpression") current = current.callee
  return isMember(current, "Context", "Service")
}

const noFactoryFunction = rule("A function does not return functions.", (context) => {
  const message = "A factory function. Write each function at the top level of the file. Only an Effect layer builds a service, with `X.of({ ... })`."
  const report = (node) => context.report({ node, message })
  return {
    [`ReturnStatement > ${FUNCTION}`]: report,
    [`ReturnStatement > ObjectExpression > Property > ${FUNCTION}`]: report,
    [`ArrowFunctionExpression > ObjectExpression > Property > ${FUNCTION}`]: report
  }
})

const noQueryInLoop = rule("A query does not run one time for each item.", (context) => {
  const message = "A query inside a loop (N+1). Run one query for all the rows: `values([...])` for an insert, `inArray(...)` for a read."
  const report = (node) => context.report({ node, message })
  return {
    [`${LOOPS} CallExpression[callee.object.name=${DATABASE}]`]: report,
    [`CallExpression[callee.property.name=/^(forEach|map|flatMap)$/] CallExpression[callee.object.name=${DATABASE}]`]: report,
    [`CallExpression[callee.property.name=/^(forEach|map|flatMap)$/] > MemberExpression[object.name=${DATABASE}]`]: report
  }
})

const noRawSql = rule("SQL is not written by hand.", (context) => {
  const message = "SQL written by hand. Use the query builder of Drizzle."
  const report = (node) => context.report({ node, message })
  return {
    'CallExpression[callee.object.name="db"][callee.property.name="execute"]': report,
    'TaggedTemplateExpression[tag.name="sql"]': report
  }
})

const noThrow = rule("An error is an Effect failure, not an exception.", (context) => {
  const message = "`throw` or `try`. An expected error is a `Schema.TaggedError` that a service returns with `return yield* new TheError(...)`."
  const report = (node) => context.report({ node, message })
  return { ThrowStatement: report, TryStatement: report }
})

const noPlainError = rule("An expected error is a Schema.TaggedError class.", (context) => ({
  'NewExpression[callee.name="Error"]'(node) {
    context.report({ node, message: "A plain `Error`. An expected error is a class made with `Schema.TaggedError`." })
  }
}))

const noDisableComment = rule("A comment does not turn off a check.", (context) => ({
  Program(node) {
    for (const comment of context.sourceCode.getAllComments()) {
      if (DISABLE.test(comment.value)) {
        context.report({ node, loc: comment.loc, message: "A comment turns off a check. Remove the comment and fix the code." })
      }
    }
  }
}))

const noEffectRun = rule("Only c.var.run runs an Effect.", (context) => {
  const report = (node) => context.report({ node, message: "Run an Effect only with `c.var.run(...)` in a route. Do not make a runtime." })
  return {
    'CallExpression[callee.object.name="Effect"][callee.property.name=/^run/]': report,
    'CallExpression[callee.object.name="ManagedRuntime"][callee.property.name="make"]': report,
    'CallExpression[callee.property.name=/^run(Promise|Sync|Fork)/]': report
  }
})

const noEnvRead = rule("A setting is read with Config.", (context) => {
  const report = (node) => context.report({ node, message: "Read a setting with `Config`, in the layer of the service. Do not read `c.env` or `process.env`." })
  return {
    'MemberExpression[object.name="c"][property.name="env"]': report,
    'MemberExpression[object.name="process"][property.name="env"]': report
  }
})

const oneDatabaseClient = rule("Only src/server/Db.ts makes a database client.", (context) => ({
  ImportDeclaration(node) {
    if (DATABASE_PACKAGES.has(node.source.value)) {
      context.report({ node, message: "Only `src/server/Db.ts` makes a database client. Get the database with `yield* Db` in a repository." })
    }
  }
}))

const noRawInput = rule("A route reads only checked input.", (context) => ({
  'MemberExpression[object.type="MemberExpression"][object.object.name="c"][object.property.name="req"][property.name!="valid"]'(node) {
    context.report({ node, message: "Read an input only with `c.req.valid(...)`, after an `sValidator` check in the route." })
  }
}))

const jsonHasStatus = rule("An answer has its status written out.", (context) => ({
  'CallExpression[callee.object.name="c"][callee.property.name="json"]'(node) {
    const status = node.arguments[1]
    if (!status) {
      context.report({ node, message: "`c.json` with no status. Write `c.json(body, status)`." })
      return
    }
    if (status.type !== "Literal" || typeof status.value !== "number") {
      context.report({ node: status, message: "Write the status as a number: `c.json(body, 404)`." })
    }
  },
  'CallExpression[callee.object.name="c"][callee.property.name="notFound"]'(node) {
    context.report({ node, message: "`c.notFound()`. Return `c.json({ message: \"...\" }, 404)`." })
  }
}))

const routesAreChained = rule("Each route is chained on the one Hono app, with its handler inline.", (context) => {
  let apps = 0
  return {
    CallExpression(node) {
      if (node.callee.type !== "MemberExpression" || !HTTP.test(node.callee.property?.name ?? "")) return
      if (typeof node.arguments[0]?.value !== "string") return
      const last = node.arguments[node.arguments.length - 1]
      if (!isFunction(last)) {
        context.report({ node: last, message: "Write the handler inline in the route, as an arrow function." })
      }
      if (node.callee.object.type === "Identifier") {
        context.report({ node, message: "Chain each route on the one `new Hono()` of the router." })
      }
    },
    'NewExpression[callee.name="Hono"]'(node) {
      apps += 1
      if (apps > 1) context.report({ node, message: "A router file has one Hono app." })
    }
  }
})

const effectFnName = rule("Effect.fn has the name <Class>.<method>.", (context) => ({
  'CallExpression[callee.object.name="Effect"][callee.property.name="fn"]'(node) {
    const first = node.arguments[0]
    if (first?.type !== "Literal" || typeof first.value !== "string") {
      context.report({ node, message: "`Effect.fn` with no name. Write `Effect.fn(\"<Class>.<method>\")(...)`." })
      return
    }
    const up = [...ancestors(context, node)].reverse()
    const declarator = up.find((a) => a.type === "VariableDeclarator")
    const owner = up.find((a) => a.type === "ClassDeclaration")
    if (!declarator || !owner) return
    const expected = `${owner.id.name}.${declarator.id.name}`
    if (first.value !== expected) {
      context.report({ node: first, message: `The name of this \`Effect.fn\` must be "${expected}".` })
    }
  }
}))

const serviceIsAClass = rule("A service or a repository is a Context.Service class with Effect.fn methods.", (context) => {
  let found = false
  const plainFunctions = new Map()
  return {
    ClassDeclaration(node) {
      if (extendsContextService(node)) found = true
    },
    VariableDeclarator(node) {
      if (isFunction(node.init)) plainFunctions.set(node.id.name, node)
    },
    'CallExpression[callee.property.name="of"] > ObjectExpression > Property'(node) {
      const name = node.value.type === "Identifier" ? node.value.name : undefined
      if (name && name !== "atomic" && plainFunctions.has(name)) {
        context.report({ node: plainFunctions.get(name), message: `Make the method "${name}" with \`Effect.fn("<Class>.${name}")\`.` })
      }
      if (isFunction(node.value)) {
        context.report({ node: node.value, message: "Make each method with `Effect.fn` in the layer, then give its name to `.of({ ... })`." })
      }
    },
    "Program:exit"(node) {
      if (!found) context.report({ node, message: "This file must have one class that extends `Context.Service`." })
    }
  }
})

const errorClassInServiceFile = rule("An expected error class is in a service file or in the module of a third-party service.", (context) => {
  const kind = kindOf(context).kind
  if (kind === "service" || kind === "module") return {}
  return {
    'MemberExpression[object.name="Schema"][property.name="TaggedError"]'(node) {
      context.report({ node, message: "Write the error class in the service file. The service raises it, and the router turns it into an answer." })
    }
  }
})

const repoHasNoError = rule("A repository has no expected error.", (context) => ({
  "YieldExpression > NewExpression"(node) {
    context.report({ node, message: "A repository does not fail with an expected error. Return the row or `undefined`." })
  }
}))

const queryEndsWithOrDie = rule("A query is an Effect that ends with Effect.orDie.", (context) => ({
  'CallExpression[callee.object.name="Effect"][callee.property.name=/^(promise|tryPromise)$/]'(node) {
    context.report({ node, message: "A Drizzle query is an Effect. Do not wrap it in `Effect.promise` or `Effect.tryPromise`." })
  },
  YieldExpression(node) {
    const call = node.argument
    if (call?.type !== "CallExpression" || rootName(call) !== "db") return
    const piped = call.callee.type === "MemberExpression" && call.callee.property?.name === "pipe"
    if (!piped || !call.arguments.some((argument) => isMember(argument, "Effect", "orDie"))) {
      context.report({ node: call, message: "End the query with `.pipe(Effect.orDie)`." })
    }
  }
}))

const transactionOnlyInAtomic = rule("Only the atomic method of a repository calls db.transaction.", (context) => ({
  'CallExpression[callee.property.name="transaction"]'(node) {
    const inAtomic = ancestors(context, node).some((a) => a.type === "VariableDeclarator" && a.id.name === "atomic")
    if (!inAtomic || !inFile(context, /\.repo\.ts$/)) {
      context.report({ node, message: "Only the `atomic` method of a repository calls `db.transaction`. Give the steps to `repo.atomic(...)`." })
    }
  },
  ":function > Identifier[name=/^(tx|trx|transaction)$/]"(node) {
    context.report({ node, message: "A transaction value. Do not pass one: each repository call inside `repo.atomic(...)` joins the transaction." })
  }
}))

const atomicStepsCallRepositories = rule("The steps of repo.atomic call only repositories.", (context) => {
  const methods = new Map()
  const yields = new Map()
  const steps = []
  return {
    VariableDeclarator(node) {
      const init = node.init
      if (init?.type === "CallExpression" && init.callee.type === "CallExpression" && isMember(init.callee.callee, "Effect", "fn")) {
        methods.set(node.id.name, init.arguments[0])
      }
    },
    'CallExpression[callee.property.name="atomic"]'(node) {
      const argument = node.arguments[0]
      if (argument?.type === "CallExpression" && argument.callee.type === "Identifier") {
        steps.push(argument.callee.name)
        return
      }
      context.report({ node, message: "Give `repo.atomic` the call of one steps method: `repo.atomic(theSteps(...))`." })
    },
    YieldExpression(node) {
      const owner = [...ancestors(context, node)].reverse().find(isFunction)
      yields.set(owner, [...(yields.get(owner) ?? []), node])
    },
    "Program:exit"() {
      for (const name of steps) {
        for (const item of yields.get(methods.get(name)) ?? []) {
          if (item.argument.type === "NewExpression") continue
          if (!/[Rr]epo$/.test(rootName(item.argument) ?? "")) {
            context.report({ node: item.argument, message: "The steps of `repo.atomic` call only repositories. Call a third-party service after `repo.atomic` returns." })
          }
        }
      }
    }
  }
})

const thirdPartyRequest = rule("A request to a third-party service is in its own module, with a tagged error, a signal, a time limit and a retry.", (context) => {
  let firstFetch
  const used = new Set()
  return {
    'CallExpression[callee.name="fetch"]'(node) {
      firstFetch ??= node
      if (inFile(context, /\.(routes|service|repo)\.ts$/)) {
        context.report({ node, message: "A request to a third-party service is in the module of that service, not in a router, a service or a repository." })
      }
      const options = node.arguments[1]
      if (options?.type !== "ObjectExpression" || !options.properties.some((property) => property.key?.name === "signal")) {
        context.report({ node, message: "Pass `signal` to `fetch`." })
      }
      if (!ancestors(context, node).some((a) => a.type === "CallExpression" && isMember(a.callee, "Effect", "tryPromise"))) {
        context.report({ node, message: "Make the request with `Effect.tryPromise`." })
      }
    },
    MemberExpression(node) {
      if (node.object?.name === "Effect" || node.object?.name === "Schema") used.add(node.property?.name)
    },
    "Program:exit"() {
      if (!firstFetch) return
      const parts = [
        ["a tagged error (`Schema.TaggedError`)", used.has("TaggedError")],
        ["a time limit (`Effect.timeoutOrElse`)", used.has("timeoutOrElse")],
        ["a retry (`Effect.retry`)", used.has("retry")]
      ]
      for (const [part, present] of parts) {
        if (!present) context.report({ node: firstFetch, message: `The module of a third-party service needs ${part}.` })
      }
    }
  }
})

const fileName = rule("Each source file has its fixed name.", (context) => {
  const { kind, className } = kindOf(context)
  let hasClass = false
  return {
    ClassDeclaration(node) {
      if (node.id?.name === className && extendsContextService(node)) hasClass = true
    },
    "Program:exit"(node) {
      if (kind === "module" && !hasClass) {
        context.report({ node, message: `\`${className}.ts\` must have the class \`${className}\` that extends \`Context.Service\`.` })
      }
      if (kind === "other") {
        context.report({ node, message: "A Worker file is `src/features/<feature>/api/<feature>.routes.ts`, `api/<feature>.service.ts` or `db/<feature>.repo.ts`, or `src/server/<name>/<Class>.ts` for the module of one third-party service." })
      }
    }
  }
})

const importsByLayer = rule("Each kind of file imports only what its layer permits.", (context) => {
  const { kind, feature } = kindOf(context)
  const can = CAN_IMPORT[kind]
  if (!can) return {}
  return {
    ImportDeclaration(node) {
      const source = resolve(context, node.source.value)
      if (!can(source, feature)) {
        context.report({ node, message: `A ${kind} file cannot import "${node.source.value}". A router calls only its service. A service calls the repository of its feature and third-party modules. Only a repository uses the database.` })
        return
      }
      const typeOnly = node.importKind === "type" || node.specifiers.every((specifier) => specifier.importKind === "type")
      if (kind === "service" && source === "src/db/schema" && !typeOnly) {
        context.report({ node, message: "A service imports only row types from the schema: `import type { ... }`." })
      }
    }
  }
})

const onlyJsonAnswers = rule("A route answers only with c.json.", (context) => {
  const report = (node) => context.report({ node, message: "A route answers only with `c.json(body, status)`." })
  return {
    'CallExpression[callee.object.name="c"][callee.property.name=/^(text|html|body|redirect|newResponse|render)$/]': report,
    'NewExpression[callee.name="Response"]': report
  }
})

const oneRunPerHandler = rule("A handler runs one service method and awaits nothing else.", (context) => {
  const runs = new Map()
  return {
    AwaitExpression(node) {
      if (!isRun(node.argument)) context.report({ node, message: "A handler awaits only `c.var.run(...)`." })
    },
    CallExpression(node) {
      if (!isRun(node)) return
      const handler = [...ancestors(context, node)].reverse().find(isFunction)
      runs.set(handler, (runs.get(handler) ?? 0) + 1)
      if (runs.get(handler) === 2) {
        context.report({ node, message: "A handler runs one service method. Put the two calls in one service method." })
      }
    }
  }
})

const onlyCatchTag = rule("Only Effect.catchTag catches an error.", (context) => ({
  MemberExpression(node) {
    if (node.object?.name === "Effect" && CATCH_ALL.test(node.property?.name ?? "")) {
      context.report({ node, message: `\`Effect.${node.property.name}\` catches a defect or each error. Catch only a named expected error, with \`Effect.catchTag\`.` })
    }
  }
}))

const thirdPartyErrorFields = rule("The error of a third-party service has the fields retryable and cause.", (context) => kindOf(context).kind !== "module" ? {} : {
  CallExpression(node) {
    const inner = node.callee
    if (inner?.type !== "CallExpression" || !isMember(inner.callee, "Schema", "TaggedError")) return
    const fields = node.arguments[1]
    const names = fields?.type === "ObjectExpression" ? fields.properties.map((property) => property.key?.name) : []
    for (const needed of ["retryable", "cause"]) {
      if (!names.includes(needed)) {
        context.report({ node, message: `The error of a third-party service needs the field \`${needed}\`.` })
      }
    }
  }
})

const classHasLayers = rule("A service class has its layers.", (context) => {
  const kind = kindOf(context).kind
  const needed = { service: ["layerNoDeps", "layer"], repo: ["layer"], module: ["layer"] }[kind]
  if (!needed) return {}
  return {
    ClassDeclaration(node) {
      if (!extendsContextService(node)) return
      const statics = node.body.body.filter((member) => member.static).map((member) => member.key?.name)
      for (const name of needed) {
        if (!statics.includes(name)) context.report({ node, message: `The class needs \`static readonly ${name}\`.` })
      }
    }
  }
})

const settingsInTheLayer = rule("A setting is read in the layer, before the methods.", (context) => ({
  'MemberExpression[object.name="Config"]'(node) {
    const inMethod = ancestors(context, node).some((a) =>
      a.type === "CallExpression" && a.callee.type === "CallExpression" && isMember(a.callee.callee, "Effect", "fn"))
    if (inMethod) context.report({ node, message: "Read a setting in the layer, before the methods, not inside a method." })
  }
}))

const noOtherFeature = rule("A feature never imports from a different feature.", (context) => {
  const own = /^src\/features\/([a-z0-9-]+)\//.exec(path(context))?.[1]
  return {
    ImportDeclaration(node) {
      const other = /^src\/features\/([a-z0-9-]+)\//.exec(resolve(context, node.source.value))?.[1]
      if (own && other && other !== own) {
        context.report({ node, message: `The feature "${own}" imports from the feature "${other}". A feature never imports from a different feature.` })
      }
    }
  }
})

// The calls of one query, from `db.select(...)` up to its last call.
const chainOf = (node) => {
  const calls = [node]
  let current = node
  while (current.parent?.type === "MemberExpression" && current.parent.parent?.type === "CallExpression") {
    current = current.parent.parent
    calls.push(current)
  }
  return calls
}

const ownerInWhere = rule("Each query has the owner in its where.", (context) => ({
  "CallExpression[callee.property.name=/^(select|update|delete)$/]"(node) {
    if (rootName(node) !== "db") return
    const where = chainOf(node).find((call) => call.callee.property?.name === "where")
    if (!where || !/\buserId\b/.test(context.sourceCode.getText(where))) {
      context.report({ node, message: "A query with no owner. Give `userId` to the `where` of each query: `and(eq(<table>.userId, userId), ...)`." })
    }
  }
}))

const selectNamesFields = rule("A query names the fields that go out.", (context) => ({
  "CallExpression[callee.property.name=/^(select|returning)$/][arguments.length=0]"(node) {
    if (rootName(node) !== "db") return
    context.report({ node, message: "A query that sends each column. Give `select` and `returning` the fields that go out: `db.select(fields)`." })
  }
}))

const noOffset = rule("A list is in pages with a cursor.", (context) => ({
  'CallExpression[callee.property.name="offset"]'(node) {
    context.report({ node, message: "`offset`. A list is in pages with a cursor: compare the sort values of the last row in the `where`." })
  }
}))

const backend = {
  meta: { name: "backend" },
  rules: {
    "no-factory-function": noFactoryFunction,
    "no-query-in-loop": noQueryInLoop,
    "no-raw-sql": noRawSql,
    "no-throw": noThrow,
    "no-plain-error": noPlainError,
    "no-disable-comment": noDisableComment,
    "no-effect-run": noEffectRun,
    "no-env-read": noEnvRead,
    "one-database-client": oneDatabaseClient,
    "no-raw-input": noRawInput,
    "json-has-status": jsonHasStatus,
    "routes-are-chained": routesAreChained,
    "effect-fn-name": effectFnName,
    "service-is-a-class": serviceIsAClass,
    "repo-has-no-error": repoHasNoError,
    "query-ends-with-or-die": queryEndsWithOrDie,
    "transaction-only-in-atomic": transactionOnlyInAtomic,
    "atomic-steps-call-repositories": atomicStepsCallRepositories,
    "third-party-request": thirdPartyRequest,
    "file-name": fileName,
    "imports-by-layer": importsByLayer,
    "only-json-answers": onlyJsonAnswers,
    "one-run-per-handler": oneRunPerHandler,
    "only-catch-tag": onlyCatchTag,
    "third-party-error-fields": thirdPartyErrorFields,
    "class-has-layers": classHasLayers,
    "settings-in-the-layer": settingsInTheLayer,
    "error-class-in-service-file": errorClassInServiceFile,
    "no-other-feature": noOtherFeature,
    "owner-in-where": ownerInWhere,
    "select-names-fields": selectNamesFields,
    "no-offset": noOffset
  }
}

const error = (names) => Object.fromEntries(names.map((name) => [`backend/${name}`, "error"]))
const sqlImport = { name: "drizzle-orm", importNames: ["sql"], message: "Use the query builder of Drizzle. Only `src/db/schema.ts` writes an SQL expression." }
const likeImport = { name: "drizzle-orm", importNames: ["like", "ilike", "notLike", "notIlike"], message: "Search is the full-text search expression of the table, from `src/db/schema.ts`." }
const unstable = { group: ["effect/unstable/*"], message: "An unstable Effect API." }
const workerFiles = ["src/server/**/*.ts", "src/db/**/*.ts", "src/features/*/api/*.ts", "src/features/*/db/*.ts"]
const otherSkills = ["src/**/*.test.ts", "src/**/*.tools.ts", "src/**/*.prompt.ts"]
const shared = ["src/server/runtime.ts", "src/server/auth.ts", "src/server/Db.ts"]

// Each rule of the list with the value "off": for the files of a different skill.
const off = (rules) => Object.fromEntries(Object.keys(rules).map((name) => [name, "off"]))
const workerRules = {
  "sonarjs/cognitive-complexity": ["error", 5],
  "max-depth": ["error", { max: 1 }],
  "max-nested-callbacks": ["error", { max: 2 }],
  "no-else-return": "error",
  "no-lonely-if": "error",
  "no-nested-ternary": "error",
  "no-console": "error",
  "no-restricted-imports": ["error", { paths: [sqlImport, likeImport], patterns: [unstable] }],
  ...error([
    "no-factory-function", "no-query-in-loop", "no-raw-sql", "no-disable-comment", "effect-fn-name", "json-has-status",
    "transaction-only-in-atomic", "atomic-steps-call-repositories", "third-party-request", "file-name", "imports-by-layer",
    "only-catch-tag", "third-party-error-fields", "class-has-layers", "settings-in-the-layer", "error-class-in-service-file",
    "no-other-feature", "no-offset", "no-throw", "no-plain-error", "no-effect-run", "no-env-read", "one-database-client"
  ])
}

export default backend

export const config = {
  jsPlugins: ["eslint-plugin-sonarjs", "./oxlint.worker.mjs"],
  ignorePatterns: ["worker-configuration.d.ts", "drizzle/**", "dist-worker/**", ".wrangler/**"],
  overrides: [
    { files: workerFiles, rules: workerRules },
    // A test file, a tools file and a prompt file have the rules of their own skill.
    { files: otherSkills, rules: off(workerRules) },
    { files: shared, rules: { "backend/no-throw": "off", "backend/no-plain-error": "off", "backend/no-effect-run": "off", "backend/no-env-read": "off", "backend/one-database-client": "off", "backend/json-has-status": "off" } },
    { files: ["src/db/schema.ts"], rules: { "backend/no-raw-sql": "off", "no-restricted-imports": ["error", { paths: [likeImport], patterns: [unstable] }] } },
    { files: ["src/features/*/api/*.routes.ts"], rules: error(["no-raw-input", "routes-are-chained", "only-json-answers", "one-run-per-handler"]) },
    { files: ["src/features/*/api/*.service.ts", "src/features/*/db/*.repo.ts"], rules: error(["service-is-a-class"]) },
    { files: ["src/features/*/db/*.repo.ts"], rules: error(["repo-has-no-error", "query-ends-with-or-die", "owner-in-where", "select-names-fields"]) }
  ]
}
