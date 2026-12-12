// An icon-only button (`<Button size="icon">`) has an accessible name. The
// jsx-a11y rules miss it: they assume that an icon child may render a label.

const iconButtonNameRule = {
  meta: {
    type: "problem",
    docs: { description: "An icon-only Button has an aria-label." },
    messages: {
      noName:
        'An icon-only Button needs a name: aria-label="<what it does>", and aria-hidden on the icon.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name?.name !== "Button") return;
        const attr = (name) => node.attributes.find((a) => a.type === "JSXAttribute" && a.name?.name === name);
        const size = attr("size")?.value?.value;
        if (typeof size !== "string" || !size.startsWith("icon")) return;
        if (attr("aria-label") || attr("aria-labelledby") || attr("asChild")) return;
        context.report({ node, messageId: "noName" });
      },
    };
  },
};

export default iconButtonNameRule;
