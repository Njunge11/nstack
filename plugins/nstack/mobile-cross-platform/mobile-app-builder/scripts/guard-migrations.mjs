// The skill's hook on Edit and Write. Only drizzle-kit writes the migrations: a migration that an
// agent writes or edits does not match its snapshot, and drizzle-kit does not detect that.
// It refuses a file in the drizzle/ folder that is next to drizzle.config.ts. One case passes:
// the first write of the migration.sql that `db:generate --custom` made, while it holds only its comment.
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";

const { cwd, tool_input } = JSON.parse(readFileSync(0, "utf8"));
const file = resolve(cwd ?? ".", tool_input?.file_path ?? "");

function migrationsFolder() {
  const parts = file.split(sep);
  for (let i = parts.length - 2; i > 0; i--) {
    if (parts[i] !== "drizzle") continue;
    const parent = parts.slice(0, i).join(sep);
    if (existsSync(join(parent, "drizzle.config.ts"))) return parent;
  }
  return null;
}

function emptyCustomMigration() {
  if (basename(file) !== "migration.sql" || !existsSync(file)) return false;
  const sql = readFileSync(file, "utf8").split("\n").filter((line) => !line.trim().startsWith("--"));
  return sql.join("").trim() === "" && existsSync(join(dirname(file), "snapshot.json"));
}

if (migrationsFolder() && !emptyCustomMigration()) {
  console.error(
    "Only drizzle-kit writes the files in drizzle/. Change schema.ts, then run `bun run db:generate --name=<name>`. " +
      "For SQL that the schema cannot give (a data change): `bun run db:generate --custom --name=<name>`, then write its migration.sql one time. " +
      "A migration that is on main never changes: correct it with a new migration.",
  );
  process.exit(2);
}
