// A backend file owns one concern, and its first doc comment states that
// concern in one sentence with no "and". Reports a file with no doc comment
// before its first statement, and a doc comment with "and" or with more than
// one sentence.

const MESSAGE =
  "A backend file owns one concern: its first doc comment states it in one sentence with no \"and\". A sentence with \"and\" is two files.";

/** The text of a doc comment, without its stars. */
function docText(comment) {
  return comment.value
    .replace(/^\*/, "")
    .split("\n")
    .map((line) => line.replace(/^\s*\*?\s?/, ""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Whether the text holds one sentence and no "and". */
function isOneConcern(text) {
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z])/);
  return text.length > 0 && sentences.length === 1 && !/\band\b/i.test(text);
}

const oneConcernSentenceRule = {
  meta: {
    type: "problem",
    docs: { description: MESSAGE },
    schema: [],
  },
  create(context) {
    return {
      Program(node) {
        const firstStatement = node.body[0];
        const end = firstStatement ? firstStatement.range[0] : Infinity;
        const doc = context.sourceCode
          .getAllComments()
          .find(
            (comment) =>
              comment.type === "Block" &&
              comment.value.startsWith("*") &&
              comment.range[1] <= end,
          );
        if (!doc || !isOneConcern(docText(doc))) {
          context.report({ node, message: MESSAGE });
        }
      },
    };
  },
};

export default oneConcernSentenceRule;
