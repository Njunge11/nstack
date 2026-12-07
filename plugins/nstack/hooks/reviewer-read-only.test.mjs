import { test } from "node:test";
import assert from "node:assert/strict";
import { decide } from "./reviewer-read-only.mjs";

const reviewer = (command, tool_name = "Bash", agent_type = "nstack:backend-feature-reviewer") => ({
  agent_type,
  tool_name,
  tool_input: { command },
});

test("a session that is not a reviewer is never blocked", () => {
  assert.equal(decide({ tool_name: "Bash", tool_input: { command: "git push" } }), null);
  assert.equal(decide({ agent_type: "Explore", tool_name: "Write", tool_input: {} }), null);
});

test("the reviewers may run the read commands and the review gates", () => {
  for (const command of [
    "git diff main",
    "git diff main...HEAD -- apps/web",
    "git log --oneline main..HEAD",
    "git status --short",
    "git branch --show-current",
    "git -C apps/web diff main --stat",
    "cd apps/web && pnpm lint",
    "cd apps/web && pnpm typecheck 2>&1 | tail -20",
    "pnpm --filter @acme/web exec vitest run --project backend",
    "TRACE_LOG=1 pnpm exec vitest run features/invites/api/__tests__/invites.router.test.ts",
    "pnpm exec eve info",
    "pnpm exec bun check --no-script",
    "pnpm exec oxlint",
    "pnpm exec bun fmt --check",
    "pnpm test:changed",
    "grep -rn 'useEffect\\|useState' features/invites | head",
    "rg -n \"createMachine\" agent/lib > /dev/null; echo $?",
    "find features -name '*.test.ts' | wc -l",
  ]) {
    assert.equal(decide(reviewer(command)), null, command);
  }
});

test("the reviewers may not run a command that writes", () => {
  for (const command of [
    "git commit -am fix",
    "git push",
    "git checkout main",
    "git branch fix/x",
    "git stash",
    "git diff main --output=patch.diff",
    "git -c core.pager=sh diff",
    "pnpm lint --fix",
    "pnpm exec oxlint --fix .",
    "pnpm exec vitest run -u",
    "pnpm exec bun fmt",
    "pnpm exec bun run build",
    "pnpm install",
    "echo x > file.ts",
    "cat a >> b",
    "git diff | tee out.txt",
    "sed -i '' 's/a/b/' file.ts",
    "awk '{print > \"f\"}' a",
    "find . -name '*.tmp' -delete",
    "find . -exec rm {} \;",
    "sort -o out.txt in.txt",
    "rm -rf features",
    "mv a b",
    "node -e \"require('fs').writeFileSync('x','')\"",
    "echo $(rm x)",
    "echo `rm x`",
    "git status; rm x",
    "git status && touch x",
  ]) {
    assert.match(decide(reviewer(command)) ?? "", /read-only/, command);
  }
});

test("the reviewers may not call a file-writing tool", () => {
  for (const tool of ["Edit", "Write", "MultiEdit", "NotebookEdit", "PowerShell"]) {
    assert.match(decide(reviewer("", tool, "nstack:frontend-feature-reviewer")) ?? "", /read-only/, tool);
  }
});

test("the hook prints a deny decision for a blocked call", async () => {
  const { execFileSync } = await import("node:child_process");
  const out = execFileSync("node", [new URL("./reviewer-read-only.mjs", import.meta.url).pathname], {
    input: JSON.stringify(reviewer("git push")),
  }).toString();
  assert.equal(JSON.parse(out).hookSpecificOutput.permissionDecision, "deny");
  const quiet = execFileSync("node", [new URL("./reviewer-read-only.mjs", import.meta.url).pathname], {
    input: JSON.stringify(reviewer("git diff main")),
  }).toString();
  assert.equal(quiet, "");
});

const mobile = (command, tool_name = "Bash") => reviewer(command, tool_name, "nstack:mobile-reviewer");

test("the mobile reviewer may run the read commands and the check of the mobile skills", () => {
  for (const command of [
    "git diff origin/main",
    "git diff origin/main --name-only",
    "git diff origin/main -- src/features/todos",
    "git log --oneline origin/main..HEAD",
    "git status --short",
    "git ls-files --others --exclude-standard",
    "git show HEAD:src/db/schema.ts",
    "bunx tsc --noEmit",
    "bunx expo lint",
    "bunx vitest run",
    "actionlint",
    "bunx tsc --noEmit 2>&1 | tail -20",
    "bunx expo lint; echo $?",
    "cd apps/mobile && bunx vitest run",
    "find .maestro/output -path '*/takeScreenshot/Todos.png' | sort | tail -1",
    "ls src/features/todos/design",
    "diff /plugins/nstack/mobile/mobile-backend/assets/src/server/Db.ts src/server/Db.ts",
    'diff -rq "/plugins/nstack/mobile/mobile-backend/assets" . | grep -v "^Only in \\."',
    "grep -rn 'it.effect.skip' src/features",
  ]) {
    assert.equal(decide(mobile(command)), null, command);
  }
  assert.equal(decide(reviewer("git diff origin/main", "Bash", "mobile-reviewer")), null);
});

test("the mobile reviewer may not run a command that writes, a build, a flow or a different check", () => {
  for (const command of [
    "git commit -m 'fix: the review'",
    "git commit -am fix",
    "git push",
    "git push origin main",
    "git fetch origin main",
    "git checkout main",
    "git stash",
    "git add -A",
    "rm src/features/todos/ui/todos-screen.tsx",
    "rm -rf src",
    "echo x > src/theme.ts",
    "git diff origin/main > review.diff",
    "bunx tsc --noEmit > tsc.log",
    "bun add zod",
    "bun install",
    "bunx tsc",
    "bunx tsc --noEmit --outDir dist",
    "bunx expo lint --fix",
    "bunx vitest",
    "bunx vitest run -u",
    "bunx expo prebuild",
    "bunx expo run:android",
    "bunx drizzle-kit generate",
    "bunx turbo run lint typecheck",
    "bun test/e2e.ts",
    "bun test/e2e-build.ts",
    "bun test/ci-emulator.ts start",
    "maestro test src/features",
    "NODE_OPTIONS=--require=./x.js bunx tsc --noEmit",
    "pnpm lint",
    "pnpm exec vitest run",
    "git status && touch x",
    "echo $(rm x)",
  ]) {
    assert.match(decide(mobile(command)) ?? "", /read-only/, command);
  }
  assert.match(decide(reviewer("git push", "Bash", "mobile-reviewer")) ?? "", /read-only/);
});

test("the mobile reviewer may not call a file-writing tool", () => {
  for (const tool of ["Edit", "Write", "MultiEdit", "NotebookEdit", "PowerShell"]) {
    assert.match(decide(mobile("", tool)) ?? "", /read-only/, tool);
  }
});

test("the check of the mobile skills is only for the mobile reviewer", () => {
  for (const command of ["bunx tsc --noEmit", "bunx expo lint", "bunx vitest run", "actionlint"]) {
    assert.match(decide(reviewer(command)) ?? "", /read-only/, command);
  }
});

test("the message of a refused command of the mobile reviewer names the check commands", () => {
  const reason = decide(mobile("bun add zod"));
  assert.match(reason, /"bun add zod" is not a read command and not a check command of the mobile skills/);
  assert.match(reason, /bunx tsc --noEmit, bunx expo lint, bunx vitest run, actionlint/);
  assert.match(reason, /Report the change as a fault line of the verdict\./);
});
