#!/bin/bash
# The workspace: the fixture Worker with the todos feature of the reference
# server, and the files of `seed/`, which have the faults of this case.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../../.." && pwd)"
cp -Rc "$repo/evals-fixture/worker-app/." .
rm -rf .eval .wrangler
cp -R "$repo/docs/mobile-reference-server/src/." src/
cp -R "$here/seed/." src/
