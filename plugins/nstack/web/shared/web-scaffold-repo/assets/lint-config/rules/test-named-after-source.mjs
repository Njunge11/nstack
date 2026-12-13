// A test file is named after the source file it tests:
// `<name>.test.ts`, or `<name>.integration.test.ts` for a workflow test.
// Reports when neither `<name>.ts` nor `<name>.tsx` exists beside the
// `__tests__` folder.
import fs from "node:fs";
import path from "node:path";

const testNamedAfterSourceRule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "A test file is named after the source file it tests, so one file holds the tests of one source file.",
    },
    messages: {
      noSource:
        "A test file is named after the source file it tests: no {{name}}.ts or {{name}}.tsx is beside __tests__.",
    },
    schema: [],
  },
  create(context) {
    return {
      Program(node) {
        const filename = context.filename;
        const match = path.basename(filename).match(/^(.+?)(?:\.integration)?\.test\.tsx?$/);
        if (!match) return;
        const name = match[1];
        const sourceDir = path.dirname(path.dirname(filename));
        const tsPath = path.join(sourceDir, `${name}.ts`);
        const tsxPath = path.join(sourceDir, `${name}.tsx`);
        if (!fs.existsSync(tsPath) && !fs.existsSync(tsxPath)) {
          context.report({ node, messageId: "noSource", data: { name } });
        }
      },
    };
  },
};

export default testNamedAfterSourceRule;
