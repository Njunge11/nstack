import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Each test runs the script as Claude Code does: the input on stdin, the answer on stdout.
const SCRIPT = fileURLToPath(new URL("./open-boxes.mjs", import.meta.url));
let folder, checklist;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "open-boxes-"));
  checklist = join(folder, "src/features/hello/checklist.md");
  mkdirSync(dirname(checklist), { recursive: true });
});
afterEach(() => rmSync(folder, { recursive: true }));

function run(input) {
  const answer = execFileSync("node", [SCRIPT], {
    input: JSON.stringify({ session_id: "s1", ...input }),
    env: { ...process.env, CLAUDE_PLUGIN_DATA: join(folder, "data") },
    encoding: "utf8",
  });
  return answer === "" ? null : JSON.parse(answer);
}
const open = (input = {}) =>
  run({ hook_event_name: "PostToolUse", tool_input: { file_path: checklist }, ...input });
const stop = (input = {}) => run({ hook_event_name: "Stop", ...input });

test("an open box holds the stop, and names its checklist one time", () => {
  writeFileSync(checklist, "- [x] One\n- [ ] Two\n");
  assert.equal(open(), null);
  open();
  const { decision, reason } = stop();
  assert.equal(decision, "block");
  assert.equal(reason.split(checklist).length - 1, 1);
});

test("each box ticked or marked [-] lets the session stop", () => {
  writeFileSync(checklist, "- [x] One\n- [-] Two: waits on the user\n");
  open();
  assert.equal(stop(), null);
});

test("the hook holds the stop one time only", () => {
  writeFileSync(checklist, "- [ ] Two\n");
  open();
  assert.equal(stop({ stop_hook_active: true }), null);
});

test("a background agent at work lets the session stop", () => {
  writeFileSync(checklist, "- [ ] Two\n");
  open();
  assert.equal(stop({ background_tasks: [{ id: "a1" }] }), null);
});

test("a session with no checklist is never held", () => {
  assert.equal(stop(), null);
});

test("a checklist of another session or of a subagent does not hold the stop", () => {
  writeFileSync(checklist, "- [ ] Two\n");
  open({ session_id: "s2" });
  open({ agent_id: "a1" });
  assert.equal(stop(), null);
});

test("a deleted checklist lets the session stop", () => {
  writeFileSync(checklist, "- [ ] Two\n");
  open();
  rmSync(checklist);
  assert.equal(stop(), null);
});
