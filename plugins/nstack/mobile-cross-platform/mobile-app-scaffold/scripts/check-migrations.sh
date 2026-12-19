#!/usr/bin/env bash
# Fails when a migration is not the work of drizzle-kit: bun run db:check
# drizzle-kit does not detect a migration that someone wrote or edited by hand, so this does.
#   1. A migration that is on main never changes: it already ran on the database. Correct it with a new one.
#   2. Each migration folder holds migration.sql and snapshot.json.
#   3. The schema files and the migrations agree: drizzle-kit has nothing to generate.
# MIGRATIONS_BASE is the commit to compare with: CI gives the commit before the push. Default: origin/main.
# A Drizzle upgrade (drizzle-kit up) and a squash rewrite old migrations. Only the user allows that:
# a commit of the push has [rewrite-migrations] in its message.
set -uo pipefail
cd "$(dirname "$0")/.."
failed=0
fail() { echo "FAILED: $*" >&2; failed=1; }

# --- 1. The migrations of main do not change ---
base="${MIGRATIONS_BASE:-origin/main}"
git rev-parse -q --verify "$base^{commit}" >/dev/null 2>&1 || base=origin/main
if git rev-parse -q --verify "$base^{commit}" >/dev/null 2>&1; then
  if git log --format=%B "$base..HEAD" | grep -qF '[rewrite-migrations]'; then
    echo "The user allows a rewrite of the migrations: [rewrite-migrations]."
  else
    changed=$(git diff --no-renames --name-status "$base...HEAD" -- drizzle | grep -E '^[MDT]')
    [ -z "$changed" ] || fail "a migration that is on main changed. Restore it, and correct it with a new migration:
$changed"
  fi
fi

# --- 2. Each migration folder is whole ---
for dir in drizzle/*/; do
  [ -d "$dir" ] || continue
  [ -f "${dir}migration.sql" ] && [ -f "${dir}snapshot.json" ] ||
    fail "${dir} is not from drizzle-kit: it needs migration.sql and snapshot.json. Delete it, then run bun run db:generate."
done

# --- 3. The schema and the migrations agree ---
answer=$(bunx drizzle-kit generate --explain --output json 2>&1 | tail -1)
case "$answer" in
  *'"status":"no_changes"'*) ;;
  *'"status":"ok"'*) fail "the schema files have a change with no migration. Run bun run db:generate --name=<name>." ;;
  *) fail "drizzle-kit gave no answer: $answer" ;;
esac

[ "$failed" = 0 ] && echo "OK: the migrations are from drizzle-kit, and they agree with the schema."
exit "$failed"
