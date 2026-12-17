// The skill's hook on read_asset. It writes the SVG that the tool returned to
// design-system/assets/<Group>/<name>, so the agent never types it again. The sha256 of the answer
// proves the file. An asset that design-system/design-system.json does not name stays as it is.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const { cwd, tool_input, tool_response } = JSON.parse(readFileSync(0, "utf8"));

function repoRoot() {
  try {
    return execFileSync("git", ["-C", cwd, "rev-parse", "--show-toplevel"], { encoding: "utf8", stdio: "pipe" }).trim();
  } catch {
    return cwd;
  }
}

function assetPath(root) {
  const index = join(root, "design-system/design-system.json");
  if (!existsSync(index)) return undefined;
  const groups = Object.entries(JSON.parse(readFileSync(index, "utf8")).assetGroups ?? {});
  for (const [group, { files = {} }] of groups) {
    const file = Object.values(files).find(({ blob, type }) => blob === tool_input.id && type === "image/svg+xml");
    if (file) return join("design-system/assets", basename(group), basename(file.name));
  }
  return undefined;
}

// The text block whose sha256 the answer names, without the tag that the tool puts around it.
function svgText() {
  const texts = [tool_response?.content ?? tool_response].flat().map((block) => block?.text ?? "");
  const sha256 = texts.join("\n").match(/"sha256":\s*"([0-9a-f]{64})"/)?.[1];
  return texts
    .map((text) => text.replace(/^<(untrusted-document-\w+)>([\s\S]*)<\/\1>$/, "$2"))
    .find((text) => createHash("sha256").update(text).digest("hex") === sha256);
}

const root = repoRoot();
const path = assetPath(root);
if (!path) process.exit(0);

const svg = svgText();
if (svg === undefined) {
  console.error(`NOT saved: ${path}. No text of the answer has its sha256. Read the asset again.`);
  process.exit(2); // Claude sees the line
}

mkdirSync(join(root, path, ".."), { recursive: true });
writeFileSync(join(root, path), svg);
const hookSpecificOutput = { hookEventName: "PostToolUse", updatedToolOutput: `Saved ${path}, sha256 checked.` };
console.log(JSON.stringify({ hookSpecificOutput }));
