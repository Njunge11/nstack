// The Stop hook of the mobile app builder. It reads the checklists that the session wrote,
// changed or read, and holds the stop only while one of them has an open box "- [ ]".
// A checklist with each box ticked or marked "[-]" lets the session stop, whatever the last
// message is about. Input and output: https://code.claude.com/docs/en/hooks, "Stop".
import { existsSync, readFileSync } from "node:fs";

const CHECKLIST = /\/src\/features\/[^/]+\/checklist\.md$/;
const OPEN_BOX = /^\s*- \[ \]/m;

// The paths of the feature checklists that the tool calls of the transcript name.
export function checklistsOf(transcript) {
  const paths = new Set();
  for (const line of transcript.split("\n")) {
    if (!line.includes("checklist.md")) continue;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const content = entry?.message?.content;
    if (!Array.isArray(content)) continue;
    for (const part of content) {
      const path = part?.type === "tool_use" ? part.input?.file_path : undefined;
      if (typeof path === "string" && CHECKLIST.test(path)) paths.add(path);
    }
  }
  return [...paths];
}

// null: the session may stop. Else the block that sends it back to the open boxes.
export function decide(input, read = readFileSync, exists = existsSync) {
  // The hook sent the session back one time already: it does not hold it a second time.
  if (input.stop_hook_active) return null;
  // A background agent works on the slice now; its result wakes the session.
  if (Array.isArray(input.background_tasks) && input.background_tasks.length > 0) {
    return null;
  }
  if (!input.transcript_path || !exists(input.transcript_path)) return null;
  const open = checklistsOf(read(input.transcript_path, "utf8")).filter(
    (path) => exists(path) && OPEN_BOX.test(read(path, "utf8")),
  );
  if (open.length === 0) return null;
  return {
    decision: "block",
    reason: `These checklists have open boxes: ${open.join(", ")}. Do each open box and tick it, or mark it [-] with its reason. Then answer with the report table, with the exact steps of each box that waits on the user.`,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const input = JSON.parse(readFileSync(0, "utf8") || "{}");
  const result = decide(input);
  if (result) process.stdout.write(JSON.stringify(result));
}
