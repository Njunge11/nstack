// An oxlint JS plugin with one rule. The rule reports each node that one of its selectors matches,
// with the message of that selector. oxlint has no rule of its own that takes a selector.
const restricted = {
  meta: {
    type: "problem",
    docs: { description: "Refuses the syntax that a selector names." },
    schema: {
      type: "array",
      items: {
        type: "object",
        properties: { selector: { type: "string" }, message: { type: "string" } },
        required: ["selector", "message"],
        additionalProperties: false
      }
    }
  },
  create(context) {
    return Object.fromEntries(context.options.map(({ selector, message }) => [selector, (node) => context.report({ node, message })]))
  }
}

export default { meta: { name: "syntax" }, rules: { restricted } }
