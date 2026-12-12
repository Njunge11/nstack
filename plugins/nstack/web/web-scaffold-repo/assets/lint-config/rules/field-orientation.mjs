// A Field sets its direction with its orientation prop, never with layout
// classes: its vertical orientation gives each child w-full. A row of parts is
// a plain div.

const LAYOUT = /^(flex|flex-row|flex-col|grid|grid-cols-\d+|inline-flex)$/;

const fieldOrientationRule = {
  meta: {
    type: "problem",
    docs: { description: "A Field is never a layout row." },
    messages: {
      layout: 'Set the direction of a Field with orientation="horizontal", never with `{{cls}}`. A row of parts is a plain div.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name?.name !== "Field") return;
        const cls = node.attributes.find((a) => a.name?.name === "className")?.value?.value;
        if (typeof cls !== "string") return;
        const hit = cls.split(/\s+/).find((c) => LAYOUT.test(c));
        if (hit) context.report({ node, messageId: "layout", data: { cls: hit } });
      },
    };
  },
};

export default fieldOrientationRule;
