// Colors are theme tokens and sizes are stock Tailwind classes. Reports, in a
// class string (`className`, `cn`, `cva`, `clsx`): an arbitrary value
// (`text-[13px]`, `bg-[#fff]`) and a raw palette color (`bg-stone-500`).
// Reports a `style` prop, except one that sets only CSS variables. Allowed: a
// CSS variable as a value (`bg-[var(--tone)]`, `bg-(--tone)`) and an
// arbitrary variant (`data-[state=open]:`).

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white";
const RAW_COLOR = new RegExp(
  `^-?(bg|text|border(-[trblxyse])?|ring|ring-offset|outline|fill|stroke|from|via|to|divide|placeholder|caret|accent|decoration|shadow)-(${PALETTE})(-\\d{2,3})?(/\\d+)?$`,
);
const CSS_VARIABLE = /(\[var\(--[\w-]+\)\]|\(--[\w-]+\))$/;
const CLASS_CALLS = new Set(["cn", "cva", "clsx", "twMerge"]);

/** The utility of a class: the part after its variants, with no `!`. */
function utilityOf(cls) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < cls.length; i += 1) {
    if (cls[i] === "[" || cls[i] === "(") depth += 1;
    else if (cls[i] === "]" || cls[i] === ")") depth -= 1;
    else if (cls[i] === ":" && depth === 0) start = i + 1;
  }
  return cls.slice(start).replace(/^!|!$/g, "");
}

function faultOf(cls) {
  const utility = utilityOf(cls);
  if (RAW_COLOR.test(utility)) return "rawColor";
  if ((utility.includes("[") || utility.includes("(")) && !CSS_VARIABLE.test(utility)) {
    return "arbitrary";
  }
  return null;
}

function isClassString(node) {
  for (let at = node.parent; at; at = at.parent) {
    if (at.type === "JSXAttribute") return at.name?.name === "className";
    if (at.type === "CallExpression" && CLASS_CALLS.has(at.callee?.name)) return true;
    if (at.type === "Program" || at.type === "JSXElement") return false;
  }
  return false;
}

function inClassCall(node) {
  for (let at = node.parent; at; at = at.parent) {
    if (at.type === "CallExpression" && CLASS_CALLS.has(at.callee?.name)) return true;
    if (at.type === "JSXAttribute" || at.type === "Program") return false;
  }
  return false;
}

/** The class strings of a class list: a className string, or the strings in a cn() call. */
function stringsOf(node) {
  const out = [];
  const walk = (n) => {
    if (!n || typeof n !== "object") return;
    if (n.type === "Literal" && typeof n.value === "string") out.push(n.value);
    for (const key of Object.keys(n)) if (key !== "parent") {
      const v = n[key];
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v.type === "string") walk(v);
    }
  };
  walk(node);
  return out.join(" ").split(/\s+/).filter(Boolean);
}

function removesFocusRing(classes) {
  const removes = classes.some((c) => /^(focus:)?outline-(none|hidden)$/.test(c));
  return removes && !classes.some((c) => c.startsWith("focus-visible:"));
}

function check(context, node, text) {
  for (const cls of text.split(/\s+/).filter(Boolean)) {
    const fault = faultOf(cls);
    if (fault) context.report({ node, messageId: fault, data: { cls } });
  }
}

const tokensOnlyRule = {
  meta: {
    type: "problem",
    docs: { description: "Colors are theme tokens; sizes are stock Tailwind classes." },
    messages: {
      rawColor:
        "`{{cls}}` is a raw palette color. Use the theme token that gives the color (bg-primary, text-muted-foreground); when no token gives it, add one to the theme.",
      arbitrary:
        "`{{cls}}` is an arbitrary value. Use the nearest stock Tailwind class. Only a CSS variable may be an arbitrary value: bg-[var(--tone)].",
      dynamicClass:
        "No class name built in a template literal: Tailwind reads source as plain text and never sees it. Map each value to a whole class string in a lookup object or in cva variants.",
      noFocusRing:
        "outline-none removes the focus ring (WCAG 2.4.7). Add a focus-visible: style in the same class list.",
      inlineStyle:
        "No inline style. Use Tailwind classes; a value with no fixed set goes through a CSS variable: style={{ '--tone': color }} and bg-[var(--tone)].",
    },
    schema: [],
  },
  create(context) {
    return {
      Literal(node) {
        if (typeof node.value === "string" && isClassString(node)) check(context, node, node.value);
      },
      TemplateElement(node) {
        if (isClassString(node)) check(context, node, node.value.cooked ?? node.value.raw);
      },
      TemplateLiteral(node) {
        if (node.expressions.length && inClassCall(node)) context.report({ node, messageId: "dynamicClass" });
      },
      CallExpression(node) {
        if (CLASS_CALLS.has(node.callee?.name) && node.callee.name !== "cva" && !inClassCall(node) && removesFocusRing(stringsOf(node))) {
          context.report({ node, messageId: "noFocusRing" });
        }
      },
      JSXAttribute(node) {
        if (node.name?.name === "className" && node.value?.type === "Literal" && removesFocusRing(stringsOf(node.value))) {
          context.report({ node, messageId: "noFocusRing" });
        }
        if (node.name?.name !== "style") return;
        const value = node.value?.expression;
        const onlyVariables =
          value?.type === "ObjectExpression" &&
          value.properties.every(
            (p) => p.type === "Property" && typeof p.key.value === "string" && p.key.value.startsWith("--"),
          );
        if (!onlyVariables) context.report({ node, messageId: "inlineStyle" });
      },
    };
  },
};

export default tokensOnlyRule;
