import { test } from "node:test";
import assert from "node:assert/strict";
import { checklistsOf, decide } from "./open-boxes.mjs";

const CHECKLIST = "/app/src/features/mpesa-connect/checklist.md";

const toolUse = (name, file_path) =>
  JSON.stringify({
    message: { content: [{ type: "tool_use", name, input: { file_path } }] },
  });

// A session whose transcript wrote the checklist, with the checklist text given.
function session(checklist, input = {}) {
  const files = {
    "/t.jsonl": [toolUse("Write", CHECKLIST), toolUse("Read", "/app/src/x.ts")].join("\n"),
    [CHECKLIST]: checklist,
  };
  const read = (path) => files[path];
  const exists = (path) => path in files;
  return decide({ transcript_path: "/t.jsonl", ...input }, read, exists);
}

test("the checklists are the feature checklists that the tool calls name", () => {
  const transcript = [
    toolUse("Write", CHECKLIST),
    toolUse("Edit", CHECKLIST),
    toolUse("Read", "/app/docs/checklist.md"),
    "not json checklist.md",
  ].join("\n");
  assert.deepEqual(checklistsOf(transcript), [CHECKLIST]);
});

test("an open box holds the stop", () => {
  const result = session("- [x] One\n- [ ] Two\n");
  assert.equal(result.decision, "block");
  assert.match(result.reason, /mpesa-connect\/checklist\.md/);
});

test("each box ticked or marked [-] lets the session stop", () => {
  assert.equal(session("- [x] One\n- [-] Two: waits on the user\n"), null);
});

test("the hook holds the stop one time only", () => {
  assert.equal(session("- [ ] Two\n", { stop_hook_active: true }), null);
});

test("a background agent at work lets the session stop", () => {
  assert.equal(session("- [ ] Two\n", { background_tasks: [{ id: "a1" }] }), null);
});

test("a session with no checklist is never held", () => {
  assert.equal(decide({ transcript_path: "/none.jsonl" }, () => "", () => false), null);
});
