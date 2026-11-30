# Runs, on the real build before a push, the full end-to-end suite of each
# app that the push changes. A failed test refuses the push. A push that
# changes no app runs only the flow files that it adds or changes.
# `pnpm flows:all` runs each app. LEFTHOOK=0 skips every hook.

# In a linked worktree, git gives a hook GIT_DIR and no work tree. A git
# command in a subfolder then takes that subfolder as the top of the repo
# (git-config, core.worktree), so `--only-changed` reads each flow file as
# new and picks every flow. Measured: 88 tests with GIT_DIR, 43 without.
# Each name is one word.
# shellcheck disable=SC2046
unset $(git rev-parse --local-env-vars)

base=origin/main

# The refs of this push, from git: `<local ref> <local sha> <remote ref> <remote sha>`.
to_main=0
sends=0
while read -r _ _ remote_ref _; do
  sends=1
  if [ "$remote_ref" = refs/heads/main ]; then to_main=1; fi
done

# git lists only the refs that it sends. A ref that the remote refuses is not
# in the list: when main moved, the list is empty, and git refuses the push
# after the hook. Measured: a push that was 17 commits behind main ran 59
# flows for 7 minutes and was refused then. With no ref to send, a run
# proves nothing, so the hook stops here.
if [ "$sends" = 0 ]; then
  # The list is empty also when the remote has each commit already.
  if git fetch --quiet origin main 2>/dev/null && git merge-base --is-ancestor HEAD "$base"; then
    echo "pre-push: main has these commits already. Nothing to push."
    exit 0
  fi
  echo "pre-push: git sends no ref: main moved. Run: git pull --rebase origin main. Then push again."
  exit 1
fi

# One push at a time on this machine. Builders push from parallel worktrees,
# and main moved while a push ran its flows: git refused that push after the
# run (measured: a run of 7 minutes, 2 times in one hour). A push waits here
# for the push before it, and the check below then sees the new main and
# refuses in a second. The lock is a folder in the shared git folder, with
# the process number of its hook. A lock whose process ended is taken.
push_lock="$(git rev-parse --path-format=absolute --git-common-dir)/push.lock"
waited=0
until mkdir "$push_lock" 2>/dev/null; do
  holder="$(cat "$push_lock/pid" 2>/dev/null || true)"
  if [ -n "$holder" ] && ! kill -0 "$holder" 2>/dev/null; then
    rm -rf "$push_lock"
    continue
  fi
  if [ "$waited" = 0 ]; then
    echo "pre-push: another push is active on this machine. This push waits for it."
  fi
  waited=1
  sleep 5
done
echo $$ >"$push_lock/pid"
trap 'rm -rf "$push_lock"' EXIT
trap 'exit 1' INT TERM
# git sends the commits of the push before this one after its hook ends.
if [ "$waited" = 1 ]; then sleep 10; fi

apps="{{APP_NAMES}}"

# turbo names each flow task that the push changes. A flow task is the full
# suite of one app, and its `inputs` in `packages/e2e/turbo.json` name the
# files that the suite tests: the apps that the run starts and the shared
# packages, with no unit test and no document. A suite that starts a second
# app names that app in its inputs too.
full=""
if git fetch --quiet origin main 2>/dev/null; then
  # The remote refuses a push to main that does not hold origin/main, but
  # only after the run. So the hook refuses it before the run.
  if [ "$to_main" = 1 ] && ! git merge-base --is-ancestor "$base" HEAD; then
    echo "pre-push: main moved. Run: git pull --rebase origin main. Then push again."
    exit 1
  fi
  # shellcheck disable=SC2086
  tasks="$(pnpm exec turbo query affected --base "$base" \
    --tasks $(printf 'flows:%s ' $apps) 2>/dev/null || true)"
  # When turbo gives no answer, each app runs.
  if ! printf '%s' "$tasks" | grep -q '"affectedTasks"'; then
    echo "pre-push: turbo gave no list of the changed flow tasks. Each app runs."
    full="$apps"
  else
    for app in $apps; do
      if printf '%s' "$tasks" | grep -q "#flows:$app\""; then full="$full $app"; fi
    done
  fi
else
  # The first push of a repo has no origin/main to compare with: each app runs.
  full="$apps"
fi

# The flow files of app $1 that the push adds or changes, as paths in the
# e2e package. A flow file imports no flow file, so a changed flow file
# changes no other flow.
changed_flows() {
  git diff --name-only --diff-filter=d "$base"...HEAD -- "packages/e2e/flows/$1" 2>/dev/null |
    sed -n 's|^packages/e2e/\(flows/.*\.spec\.ts\)$|\1|p'
}

# One run at a time on this machine: `pnpm flows` waits for the run that
# holds the lock (`packages/e2e/support/run.ts`).
ran=0
for app in $apps; do
  ls "packages/e2e/flows/$app"/*.spec.ts >/dev/null 2>&1 || continue
  files=""
  case " $full " in
  *" $app "*)
    echo "pre-push: the push changes code that the $app flows test. The full end-to-end suite of $app runs."
    ;;
  *)
    files="$(changed_flows "$app")"
    [ -n "$files" ] || continue
    echo "pre-push: the push changes flow files of $app and no code of the app. Only these files run:"
    echo "$files"
    ;;
  esac
  ran=1
  # shellcheck disable=SC2086
  APP="$app" pnpm flows $files || {
    echo "pre-push: an end-to-end test of $app failed. Open packages/e2e/.output/report/$app-flows/index.html. Correct the cause, commit, then push again."
    exit 1
  }
done

if [ "$ran" = 0 ]; then
  echo "pre-push: the push changes no app and no flow. No end-to-end run."
fi
