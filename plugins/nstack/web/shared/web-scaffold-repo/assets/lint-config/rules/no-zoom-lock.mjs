// The page never stops the person from zooming: no `maximumScale` or
// `userScalable: false` in the Next.js viewport, and no `maximum-scale` or
// `user-scalable=no` in a viewport meta tag.

const noZoomLockRule = {
  meta: {
    type: "problem",
    docs: { description: "Never disable zoom." },
    messages: { zoomLock: "Never disable zoom: remove maximumScale and userScalable from the viewport." },
    schema: [],
  },
  create(context) {
    return {
      Property(node) {
        const key = node.key?.name ?? node.key?.value;
        if (key === "maximumScale" || (key === "userScalable" && node.value?.value === false)) {
          context.report({ node, messageId: "zoomLock" });
        }
      },
      JSXAttribute(node) {
        const value = node.value?.value;
        if (node.name?.name === "content" && typeof value === "string" && /maximum-scale|user-scalable\s*=\s*no/.test(value)) {
          context.report({ node, messageId: "zoomLock" });
        }
      },
    };
  },
};

export default noZoomLockRule;
