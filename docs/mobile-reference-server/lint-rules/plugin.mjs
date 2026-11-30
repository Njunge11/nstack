// The custom lint rules of the backend, as an oxlint JS plugin.
// Format: oxlint docs, "Writing JS Plugins" (the plugin API of ESLint).
// Each rule reports the code that one of its selectors matches.

const DATABASE = "/^(db|.*[Rr]epo)$/"
const LOOPS = ":matches(ForStatement, ForOfStatement, ForInStatement, WhileStatement, DoWhileStatement)"
const FUNCTION = ":matches(ArrowFunctionExpression, FunctionExpression)"

const noFactoryFunction = {
  meta: { type: "problem", docs: { description: "A function does not return functions." } },
  create(context) {
    const message = "A factory function. Write each function at the top level of the file. Only an Effect layer builds a service, with `X.of({ ... })`."
    const report = (node) => context.report({ node, message })
    return {
      [`ReturnStatement > ${FUNCTION}`]: report,
      [`ReturnStatement > ObjectExpression > Property > ${FUNCTION}`]: report,
      [`ArrowFunctionExpression > ObjectExpression > Property > ${FUNCTION}`]: report
    }
  }
}

const noQueryInLoop = {
  meta: { type: "problem", docs: { description: "A query does not run one time for each item." } },
  create(context) {
    const message = "A query inside a loop (N+1). Run one query for all the rows: `values([...])` for an insert, `inArray(...)` for a read."
    const report = (node) => context.report({ node, message })
    return {
      [`${LOOPS} CallExpression[callee.object.name=${DATABASE}]`]: report,
      [`CallExpression[callee.property.name=/^(forEach|map|flatMap)$/] CallExpression[callee.object.name=${DATABASE}]`]: report,
      [`CallExpression[callee.property.name=/^(forEach|map|flatMap)$/] > MemberExpression[object.name=${DATABASE}]`]: report
    }
  }
}

const noRawSql = {
  meta: { type: "problem", docs: { description: "SQL is not written by hand." } },
  create(context) {
    const message = "SQL written by hand. Use the query builder of Drizzle."
    const report = (node) => context.report({ node, message })
    return {
      'CallExpression[callee.object.name="db"][callee.property.name="execute"]': report,
      'TaggedTemplateExpression[tag.name="sql"]': report
    }
  }
}

const noThrow = {
  meta: { type: "problem", docs: { description: "An error is an Effect failure, not an exception." } },
  create(context) {
    const message = "`throw` or `try`. An expected error is a `Schema.TaggedError` that a service returns with `return yield* new TheError(...)`."
    const report = (node) => context.report({ node, message })
    return { ThrowStatement: report, TryStatement: report }
  }
}

export default {
  meta: { name: "backend" },
  rules: {
    "no-factory-function": noFactoryFunction,
    "no-query-in-loop": noQueryInLoop,
    "no-raw-sql": noRawSql,
    "no-throw": noThrow
  }
}
