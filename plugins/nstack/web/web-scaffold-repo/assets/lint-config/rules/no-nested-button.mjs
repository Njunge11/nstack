// A button never contains a button or a link: the HTML content model of a
// button allows no interactive content (MDN, <button>).

const INTERACTIVE = new Set(["Button", "button", "a", "Link"]);
const BUTTONS = new Set(["Button", "button"]);

const noNestedButtonRule = {
  meta: {
    type: "problem",
    docs: { description: "No interactive element inside a button." },
    messages: {
      nested: "A button never contains a button or a link. Put the control beside the button, not inside it.",
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (!INTERACTIVE.has(node.name?.name)) return;
        for (let at = node.parent?.parent; at; at = at.parent) {
          if (at.type === "JSXAttribute" || at.type === "Program") return;
          if (at.type === "JSXElement" && BUTTONS.has(at.openingElement.name?.name)) {
            context.report({ node, messageId: "nested" });
            return;
          }
        }
      },
    };
  },
};

export default noNestedButtonRule;
