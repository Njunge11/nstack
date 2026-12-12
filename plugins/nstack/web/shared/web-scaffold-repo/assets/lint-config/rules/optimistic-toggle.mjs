// A switch or checkbox follows each click at once: it is never disabled while
// its save runs, which dims it and drops the next click.

const TOGGLES = new Set(["Switch", "Checkbox"]);

function readsPending(node) {
  if (!node || typeof node !== "object") return false;
  if (node.type === "Identifier" && node.name === "isPending") return true;
  if (node.type === "MemberExpression" && node.property?.name === "isPending") return true;
  return ["left", "right", "argument", "test", "consequent", "alternate", "object", "expression"].some((k) => readsPending(node[k]));
}

const optimisticToggleRule = {
  meta: {
    type: "problem",
    docs: { description: "A toggle is not disabled while it saves." },
    messages: {
      disabled: "A switch or checkbox is never disabled while it saves: it follows each click at once (recipe-mutation-feedback, "A switch or checkbox that saves on click").",
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (!TOGGLES.has(node.name?.name)) return;
        const disabled = node.attributes.find((a) => a.name?.name === "disabled");
        if (readsPending(disabled?.value?.expression)) context.report({ node: disabled, messageId: "disabled" });
      },
    };
  },
};

export default optimisticToggleRule;
