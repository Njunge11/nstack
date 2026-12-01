// The lint rules of agent code. `eslint.config.js` adds this list to its `defineConfig` list.
const { posix } = require("node:path")

const MODEL_FILE = "src/chat/api/chat.model"
const MODEL_PACKAGES = /^(agents\/models\/|workers-ai-provider$|ai-gateway-provider$|@ai-sdk\/(?!react$|provider$|provider-utils$))/
const USER = /^(user|userId|user_id|owner|ownerId|owner_id)$/
const TOOL_PARTS = ["description", "inputSchema", "contextSchema", "execute"]
const SPANS = /^(startSpan|withSpan|withActiveSpan|enterSpan)$/

const rule = (description, create) => ({ meta: { type: "problem", docs: { description } }, create })
// The path of the file from `src/`, with no extension, for example `src/features/todos/api/todos.tools`.
const path = (context) => context.filename.replace(/^.*\/src\//, "src/").replace(/\.tsx?$/, "")
// The path of an import from `src/`, with no extension. A package keeps its name.
const resolve = (context, source) => {
  if (source.startsWith("@/")) return `src/${source.slice(2)}`
  return source.startsWith(".") ? posix.join(posix.dirname(path(context)), source) : source
}
const isTypeOnly = (node) => node.importKind === "type" || (node.specifiers.length > 0 && node.specifiers.every((specifier) => specifier.importKind === "type"))
const keyName = (property) => property.key?.name ?? property.key?.value
const isToolCall = (node) => node.callee.name === "tool" && node.arguments[0]?.type === "ObjectExpression"
const isContextCall = (node) =>
  node.type === "CallExpression" && node.callee.type === "MemberExpression" && node.callee.object?.name === "context" && /^(run|remind)$/.test(node.callee.property?.name)

const modelInOneModule = rule("One module names the model.", (context) => {
  if (path(context) === MODEL_FILE) return {}
  const message = "Only `src/chat/api/chat.model.ts` names a model. The agent gets its model from `chatModel(env)`."
  return {
    ImportDeclaration(node) {
      if (MODEL_PACKAGES.test(node.source.value)) context.report({ node, message })
    },
    "MemberExpression[property.name=/^CHAT_MODEL(_EFFORT)?$/]": (node) => context.report({ node, message })
  }
})

const turnHasLimits = rule("Each model call has a step limit and the stop signal.", (context) => ({
  CallExpression(node) {
    const name = node.callee.name ?? node.callee.property?.name
    if (!/^(streamText|generateText)$/.test(name) || node.arguments[0]?.type !== "ObjectExpression") return
    const keys = node.arguments[0].properties.map(keyName)
    if (!keys.includes("stopWhen")) context.report({ node, message: "A turn with no step limit. Give `stopWhen: isStepCount(...)`." })
    if (!keys.includes("abortSignal")) context.report({ node, message: "A turn that the person cannot stop. Give `abortSignal: options?.abortSignal`." })
  }
}))

const toolShape = rule("A tool is a description, an input schema and one call of a service.", (context) => ({
  CallExpression(node) {
    if (!isToolCall(node)) return
    const properties = node.arguments[0].properties
    for (const part of TOOL_PARTS) {
      if (!properties.some((property) => keyName(property) === part)) context.report({ node, message: `A tool with no \`${part}\`. A tool is a description, an input schema, the context of the server and one call of a service.` })
    }
    const execute = properties.find((property) => keyName(property) === "execute")?.value
    if (!execute) return
    const calls = []
    const visit = (child) => {
      if (!child || typeof child.type !== "string") return
      if (isContextCall(child)) calls.push(child)
      for (const key of context.sourceCode.visitorKeys[child.type] ?? []) [child[key]].flat().forEach(visit)
    }
    visit(execute.body)
    if (calls.length !== 1) context.report({ node: execute, message: `A tool makes one call of a service: one \`context.run(...)\`. This tool has ${calls.length}. Put the steps in one service method.` })
  }
}))

const userFromServer = rule("A tool gets the user from the server.", (context) => ({
  CallExpression(node) {
    if (!isToolCall(node)) return
    const input = node.arguments[0].properties.find((property) => keyName(property) === "inputSchema")?.value
    const visit = (child) => {
      if (!child || typeof child.type !== "string") return
      if (child.type === "Property" && USER.test(keyName(child))) context.report({ node: child, message: "The model gives the user. A tool gets the user from the server: `context.userId`." })
      for (const key of context.sourceCode.visitorKeys[child.type] ?? []) [child[key]].flat().forEach(visit)
    }
    visit(input)
  }
}))

const toolImports = rule("A tool calls only the service of its feature.", (context) => {
  const feature = /^src\/features\/([a-z0-9-]+)\/api\/\1\.tools$/.exec(path(context))?.[1]
  const can = (source) => ["ai", "zod", "effect", "src/chat/api/chat.turn"].includes(source) || source === `src/features/${feature}/api/${feature}.service`
  return {
    ImportDeclaration(node) {
      const source = resolve(context, node.source.value)
      if (source === "src/db/schema" && isTypeOnly(node)) return
      if (!can(source)) context.report({ node, message: `A tools file cannot import "${node.source.value}". A tool has no business rule and no query: it calls the service of its feature with \`context.run(...)\`.` })
    }
  }
})

const noAgentTest = rule("Nothing of the agent has an automatic test.", (context) => {
  const message = "Nothing of the agent has an automatic test or an eval. The developer tests the agent by hand with the trace."
  const isTestFile = /\.(test|spec|eval)$/.test(path(context)) && /^src\/chat\/|\.(tools|prompt)\.(test|spec|eval)$/.test(path(context))
  return {
    Program(node) {
      if (isTestFile) context.report({ node, message })
    },
    'ImportDeclaration[source.value="ai/test"]': (node) => context.report({ node, message })
  }
})

const noHandWrittenSpan = rule("The trace is configuration only.", (context) => ({
  [`MemberExpression[property.name=${SPANS}]`]: (node) =>
    context.report({ node, message: "A hand-written span. The trace of a turn is a built-in feature: `wrapAISDK` in `src/chat/api/chat.agent.ts` and `observability` in `wrangler.jsonc`." })
}))

const uiImportsTypes = rule("UI code imports agent code only as a type.", (context) => ({
  ImportDeclaration(node) {
    if (/^src\/chat\/(api|db)\//.test(resolve(context, node.source.value)) && !isTypeOnly(node)) {
      context.report({ node, message: "UI code imports Worker code only with `import type`." })
    }
  }
}))

const agent = {
  rules: {
    "model-in-one-module": modelInOneModule,
    "turn-has-limits": turnHasLimits,
    "tool-shape": toolShape,
    "user-from-server": userFromServer,
    "tool-imports": toolImports,
    "no-agent-test": noAgentTest,
    "no-hand-written-span": noHandWrittenSpan,
    "ui-imports-types": uiImportsTypes
  }
}

const error = (names) => Object.fromEntries(names.map((name) => [`agent/${name}`, "error"]))
const agentFiles = ["src/chat/api/**/*.ts", "src/chat/db/**/*.ts", "src/**/*.tools.ts", "src/**/*.prompt.ts"]
const uiFiles = ["src/{app,api,components}/**", "src/chat/ui/**", "src/features/*/ui/**"]

module.exports = [
  { files: ["src/**/*.ts", "src/**/*.tsx"], plugins: { agent }, rules: error(["model-in-one-module", "turn-has-limits", "no-agent-test"]) },
  {
    files: agentFiles,
    rules: {
      // Agent code is Worker code: it has no React, it writes `ReadonlyArray<A>`, and `cloudflare:workers` is a module of the Worker runtime.
      "react-hooks/rules-of-hooks": "off",
      "@typescript-eslint/array-type": "off",
      "import/no-unresolved": ["error", { ignore: ["^cloudflare:"] }],
      ...error(["no-hand-written-span"])
    }
  },
  { files: ["src/**/*.tools.ts"], rules: error(["tool-shape", "user-from-server"]) },
  { files: ["src/features/*/api/*.tools.ts"], rules: error(["tool-imports"]) },
  { files: uiFiles, rules: error(["ui-imports-types"]) }
]
