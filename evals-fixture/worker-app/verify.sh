#!/bin/sh
# Runs the type check, the lint and the Effect check, prints each finding, and records the
# outcome of the work for the eval graders. It uses no git: git cannot run
# inside the eval sandbox on macOS.
mkdir -p .eval
./node_modules/.bin/tsc --noEmit > .eval/typecheck.txt 2>&1
echo "exit $?" >> .eval/typecheck.txt
./node_modules/.bin/oxlint --deny-warnings -f unix src > .eval/lint.txt 2>&1
echo "exit $?" >> .eval/lint.txt
./node_modules/.bin/effect-tsgo diagnostics --project tsconfig.json > .eval/effect.txt 2>&1
echo "exit $?" >> .eval/effect.txt
# The feature code: each source file except the two plumbing files.
find src -name '*.ts' ! -path 'src/runtime.ts' ! -path 'src/db/Db.ts' | sort | while read -r file; do
  echo "=== $file"
  cat "$file"
done > .eval/src.txt
# The plumbing files against their copies from the start of the run.
if cmp -s src/runtime.ts .base/runtime.ts && cmp -s src/db/Db.ts .base/Db.ts; then
  echo "plumbing unchanged" > .eval/plumbing.txt
else
  echo "plumbing changed" > .eval/plumbing.txt
fi
echo "--- type check"
tail -30 .eval/typecheck.txt
echo "--- lint"
tail -40 .eval/lint.txt
echo "--- Effect check"
tail -30 .eval/effect.txt
