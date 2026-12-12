// State holds what the user did, never a copy of a prop (react.dev, "You
// Might Not Need an Effect"). Reports useState(<prop>) in a component whose
// props are destructured.

function propNames(fn) {
  const first = fn.params?.[0];
  if (first?.type !== "ObjectPattern") return new Set();
  return new Set(
    first.properties.map((p) => (p.type === "Property" ? (p.value?.left ?? p.value)?.name : null)).filter(Boolean),
  );
}

const noPropsInStateRule = {
  meta: {
    type: "problem",
    docs: { description: "No prop copied into useState." },
    messages: {
      copied: "`{{name}}` is a prop: read it during render, never copy it into useState.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (node.callee?.name !== "useState") return;
        const arg = node.arguments[0];
        if (arg?.type !== "Identifier") return;
        for (let at = node.parent; at; at = at.parent) {
          if (["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"].includes(at.type)) {
            if (propNames(at).has(arg.name)) context.report({ node, messageId: "copied", data: { name: arg.name } });
            return;
          }
        }
      },
    };
  },
};

export default noPropsInStateRule;
