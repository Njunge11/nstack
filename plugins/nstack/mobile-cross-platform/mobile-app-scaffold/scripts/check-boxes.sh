#!/usr/bin/env bash
# The pre-commit hook of the checklists (src/features/*/checklist.md): one commit is one box.
#   1. A commit ticks one box. A ticked line that only moves or changes its text is not a new tick.
#   2. A box of Screens or Rules comes with its code or its test. A box of Checks has no file of its own.
# Without rule 2, all the code can go into the first commit, and the other boxes into empty ones.
set -euo pipefail
lists=':(top,glob)**/src/features/*/checklist.md'
diff=$(git diff --cached --no-ext-diff --no-color --unified=0 -M -- "$lists")
lines() { grep -E "^\\$1[[:space:]]*- \[[xX]\] " <<<"$diff" | cut -c2- || true; }
count() { lines "$1" | grep -c . || true; }
refuse() { printf '%s\n' "$@" >&2; exit 1; }

ticks=$(($(count +) - $(count -)))
[ "$ticks" -ge 1 ] || exit 0
[ "$ticks" -eq 1 ] || refuse "This commit ticks $ticks boxes. One commit ticks one box, with only the files of that box." \
  "Take the other ticks and their files out of the commit, then commit box by box."

others=$(git diff --cached --name-only -- ':(top)' ":(top,exclude,glob)**/src/features/*/checklist.md")
[ -z "$others" ] || exit 0
new=$(lines + | grep -vxFf <(lines -; echo "- [x]") || true)
while IFS= read -r list; do
  checks=$(git show ":$list" | awk '/^## /{on = ($2 == "Checks")} on')
  while IFS= read -r line; do
    grep -qxF -- "$line" <<<"$checks" || refuse "This commit ticks a box with no code and no test:" "  $line" \
      "Commit the box together with the files that build and prove it."
  done <<<"$new"
done < <(git diff --cached --name-only -- "$lists")
