// Two hooks of the mobile app builder, https://code.claude.com/docs/en/hooks:
// - PostToolUse on Read, Edit and Write of a feature checklist: it records the path for the session.
// - Stop: it holds the stop only while a recorded checklist has an open box "- [ ]".
// A checklist with each box ticked or marked "[-]" lets the session stop, whatever the last
// message is about. The transcript is not read: it grows with the session, past the longest
// string of Node, and it can lag the conversation.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const OPEN_BOX = /^\s*- \[ \]/m;

// One path on each line, one file for each session. CLAUDE_PLUGIN_DATA stays when the plugin updates.
const recordOf = (data, sessionId) => join(data, "checklists", sessionId);

function recorded(record) {
  if (!existsSync(record)) return [];
  return readFileSync(record, "utf8").split("\n").filter(Boolean);
}

export function remember(input, data) {
  // A subagent does not hold the stop of the session that started it.
  if (input.agent_id) return;
  const record = recordOf(data, input.session_id);
  const path = input.tool_input.file_path;
  if (recorded(record).includes(path)) return;
  mkdirSync(join(data, "checklists"), { recursive: true });
  appendFileSync(record, `${path}\n`);
}

// null: the session may stop. Else the block that sends it back to the open boxes.
export function decide(input, data) {
  // The hook sent the session back one time already: it does not hold it a second time.
  if (input.stop_hook_active) return null;
  // A background agent works on the slice now; its result wakes the session.
  if (input.background_tasks?.length > 0) return null;
  const open = recorded(recordOf(data, input.session_id)).filter(
    (path) => existsSync(path) && OPEN_BOX.test(readFileSync(path, "utf8")),
  );
  if (open.length === 0) return null;
  return {
    decision: "block",
    reason: `These checklists have open boxes: ${open.join(", ")}. Do each open box and tick it, or mark it [-] with its reason. Then answer with the report table, with the exact steps of each box that waits on the user.`,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const input = JSON.parse(readFileSync(0, "utf8"));
  const data = process.env.CLAUDE_PLUGIN_DATA;
  if (input.hook_event_name === "PostToolUse") {
    remember(input, data);
  } else {
    const result = decide(input, data);
    if (result) process.stdout.write(JSON.stringify(result));
  }
}
