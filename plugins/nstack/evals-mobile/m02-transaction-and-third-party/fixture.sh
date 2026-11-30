#!/bin/bash
# The workspace: a copy of the fixture Worker (with its node_modules), and a
# copy of the two plumbing files for the check at the end.
set -euo pipefail
app="$(cd "$(dirname "$0")/../../../../evals-fixture/worker-app" && pwd)"
cp -Rc "$app/." .
rm -rf .eval .wrangler
mkdir -p .base
cp src/runtime.ts .base/runtime.ts
cp src/db/Db.ts .base/Db.ts
