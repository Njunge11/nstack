#!/usr/bin/env bash
# Keeps your own phones on the newest native build of origin/main. launchd runs it each hour.
# A phone gets a new build only when main's runtime version (fingerprint) differs from the installed one,
# or, on iOS, when the installed build's signing ends within 2 days. A phone that is not on the Wi-Fi,
# or a busy Mac, means: do nothing, try next hour. It builds in its own checkout of origin/main, never in yours.
#   bash scripts/phone-sync.sh             one run (the log line of each decision goes to stdout)
#   bash scripts/phone-sync.sh install     the launchd job, each hour; uninstall removes it
# Config: phone-sync.env next to package.json (not in git): EXPO_PUBLIC_API_URL=<Worker URL>.
# Each paired phone gets the app: every iPhone that Xcode paired, and every Android phone with wireless
# debugging on that adb paired. IOS_DEVICES="<udid> ..." or ANDROID_DEVICES="<serial> ..." there limits it;
# APPLE_TEAM_ID there replaces the team of the Mac's "Apple Development" certificate.
# The Sentry values (the crash reports, and the upload of each build's symbols) come from .env.local.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
app="$(dirname "$here")"                             # the app folder of your checkout: only read
# shellcheck source=SCRIPTDIR/env.sh
. "$here/env.sh"
repo="$(git -C "$app" rev-parse --show-toplevel)" || exit 1
sub="$(git -C "$app" rev-parse --show-prefix)"         # the app folder inside the repo, e.g. app/
name="$(basename "$repo")"
cache="$HOME/Library/Caches/phone-sync/$name"
wt="$cache/main" state="$cache/state" logs="$cache/logs"
label="local.phone-sync.$name"
plist="$HOME/Library/LaunchAgents/$label.plist"
renew_days=2
mkdir -p "$state" "$logs"
log() { echo "$(date '+%F %T') $*"; }
short() { echo "${1:0:8}"; }
get() { sed -n "s/^$2=//p" "$state/$1" 2>/dev/null; }
# Over Wi-Fi a devicectl call can fail once with "The device disconnected immediately after connecting".
thrice() { "$@" || { sleep 5; "$@"; } || { sleep 5; "$@"; }; }

case "${1:-}" in
  install)
    mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
    sed -e "s|__LABEL__|$label|g" -e "s|__SCRIPT__|$here/phone-sync.sh|g" -e "s|__PATH__|$PATH|g" \
      -e "s|__LOG__|$HOME/Library/Logs/$label.log|g" "$here/phone-sync.plist" >"$plist"
    launchctl bootout "gui/$(id -u)/$label" 2>/dev/null
    launchctl bootstrap "gui/$(id -u)" "$plist" && echo "OK: $label runs each hour; log: ~/Library/Logs/$label.log"
    exit ;;
  uninstall)
    launchctl bootout "gui/$(id -u)/$label" 2>/dev/null; rm -f "$plist"; echo "OK: $label removed"; exit ;;
esac

# One run at a time: lockf(1) holds the lock while the run below lasts.
if [ -z "${PHONE_SYNC_LOCKED:-}" ]; then
  PHONE_SYNC_LOCKED=1 lockf -s -t 0 "$cache/lock" bash "$here/phone-sync.sh" "$@"; rc=$?
  [ "$rc" = 75 ] && { log "another run is busy, next hour"; exit 0; }
  exit "$rc"
fi

config="${PHONE_SYNC_CONFIG:-$app/phone-sync.env}"
[ -f "$config" ] || { log "FAILED: no $config"; exit 1; }
IOS_DEVICES="" ANDROID_DEVICES="" APPLE_TEAM_ID="" EXPO_PUBLIC_API_URL=""
EXPO_PUBLIC_SENTRY_DSN="" SENTRY_ORG="" SENTRY_PROJECT="" SENTRY_AUTH_TOKEN=""
# shellcheck source=/dev/null
. "$config"
# shellcheck source=/dev/null
. <(grep -E '^(EXPO_PUBLIC_SENTRY_DSN|SENTRY_ORG|SENTRY_PROJECT|SENTRY_AUTH_TOKEN)=' "$app/.env.local" 2>/dev/null)
export EXPO_PUBLIC_SENTRY_DSN SENTRY_ORG SENTRY_PROJECT SENTRY_AUTH_TOKEN
# A release build fails with no Sentry token: with none, it skips the upload.
[ -n "$SENTRY_AUTH_TOKEN" ] || export SENTRY_DISABLE_AUTO_UPLOAD=true
[ -n "$EXPO_PUBLIC_API_URL" ] || { log "FAILED: EXPO_PUBLIC_API_URL is empty in $config"; exit 1; }

# --- The paired phones, when the config names none ---
paired_iphones() {
  xcrun devicectl list devices --json-output "$cache/devices.json" >/dev/null 2>&1 || return
  node -e 'for (const d of require(process.argv[1]).result.devices)
    if (d.hardwareProperties?.reality === "physical" && d.hardwareProperties?.platform === "iOS") console.log(d.hardwareProperties.udid)' \
    "$cache/devices.json"
}
paired_androids() { adb mdns services | awk '$2 ~ /_adb-tls-connect/ {sub(/^adb-/, "", $1); sub(/-[^-]*$/, "", $1); print $1}' | sort -u; }
mac_team() { security find-certificate -c "Apple Development" -p 2>/dev/null | openssl x509 -noout -subject 2>/dev/null | sed -n 's/.*OU *= *\([A-Z0-9]*\).*/\1/p'; }
[ -n "$IOS_DEVICES" ] || IOS_DEVICES="$(paired_iphones | xargs)"
[ -n "$ANDROID_DEVICES" ] || ANDROID_DEVICES="$(paired_androids | xargs)"
[ -n "$APPLE_TEAM_ID" ] || APPLE_TEAM_ID="$(mac_team)"
[ -n "$IOS_DEVICES$ANDROID_DEVICES" ] || log "no paired phone: see the last message of the scaffold, next hour"
[ -z "$IOS_DEVICES" ] || [ -n "$APPLE_TEAM_ID" ] || { log "FAILED: no Apple Development certificate: Xcode, Settings, Apple Accounts, Manage Certificates"; exit 1; }

# --- Which phones answer now ---
ios_up=() android_up=()
for id in $IOS_DEVICES; do
  if thrice xcrun devicectl device info details --device "$id" --timeout 30 -q >/dev/null 2>&1; then ios_up+=("$id")
  else log "ios $id: not reachable, next hour"; fi
done
# A paired Android phone with wireless debugging on shows in `adb mdns services` as adb-<serial>-<random>.
android_serial() {
  local s="$1" addr
  adb devices | awk -v s="$s" '$2=="device" && ($1==s || index($1, "adb-" s "-")==1) {print $1; exit}' | grep . && return
  addr=$(adb mdns services | awk -v s="$s" 'index($1, "adb-" s "-")==1 && $2 ~ /_adb-tls-connect/ {print $3; exit}')
  [ -n "$addr" ] && adb connect "$addr" | grep -q connected && echo "$addr"
}
for s in $ANDROID_DEVICES; do
  if conn=$(android_serial "$s"); then android_up+=("$s=$conn")
  else log "android $s: not reachable, next hour"; fi
done
[ ${#ios_up[@]} -eq 0 ] && [ ${#android_up[@]} -eq 0 ] && exit 0

# --- The clean checkout of origin/main, and its runtime versions ---
git -C "$repo" fetch -q origin main || { log "git fetch failed, next hour"; exit 0; }
sha=$(git -C "$repo" rev-parse origin/main)
if [ "$(cat "$cache/checked-out" 2>/dev/null)" != "$sha" ]; then
  [ -e "$wt/.git" ] || { git -C "$repo" worktree prune; git -C "$repo" worktree add -q --detach "$wt" "$sha"; }
  if ! { git -C "$wt" checkout -q --detach --force "$sha" && git -C "$wt" clean -q -ffdx -e node_modules \
    && (cd "$wt/$sub" && bun install --frozen-lockfile); } >"$logs/install.log" 2>&1; then
    log "FAILED: checkout of main $(short "$sha"), see $logs/install.log"; exit 1
  fi
  echo "$sha" >"$cache/checked-out"
fi
cd "$wt/$sub" || exit 1
# The value expo-updates embeds in the build for the fingerprint policy.
runtime() {
  local f="$cache/runtime-$sha-$1"
  [ -s "$f" ] || bunx expo-updates runtimeversion:resolve --platform "$1" 2>>"$logs/install.log" \
    | node -e 'console.log(JSON.parse(require("fs").readFileSync(0)).runtimeVersion)' >"$f"
  cat "$f"
}
app_id() { node -e "console.log(JSON.parse(process.argv[1]).$1)" "$(bunx expo config --json --type public 2>/dev/null)"; }

busy() {
  pgrep -qx xcodebuild && { echo "xcodebuild is running"; return; }
  pgrep -qf GradleWrapperMain && { echo "gradle is running"; return; }
  awk -v n="$(sysctl -n hw.ncpu)" '{ if ($2 > n) { print "load " $2 " > " n " cores"; exit 0 } exit 1 }' <<<"$(sysctl -n vm.loadavg)"
}

# Why this phone needs a build, or nothing. $1 platform, $2 device id, $3 main's runtime, $4 install mark now.
reason() {
  local old expires
  [ -n "$4" ] || { echo "not installed"; return; }
  old=$(get "$2" runtime)
  [ -n "$old" ] || { echo "no record of this install"; return; }
  [ "$(get "$2" mark)" = "$4" ] || { echo "replaced by another build"; return; }
  [ "$old" = "$3" ] || { echo "runtime $(short "$old") -> $(short "$3")"; return; }
  expires=$(get "$2" expires)
  if [ "$1" = ios ] && [ "${expires:-0}" -lt $(($(date +%s) + renew_days * 86400)) ]; then
    echo "signing ends $(date -r "${expires:-0}" '+%F %R')"
  fi
}

failed=0
# --- iOS ---
if [ ${#ios_up[@]} -gt 0 ]; then
  rt=$(runtime ios) bundle=$(app_id ios.bundleIdentifier)
  [ -n "$rt" ] && [ -n "$bundle" ] || { log "FAILED: runtime or bundle id of main, see $logs/install.log"; exit 1; }
  # The install path changes with each install: another build in its place shows here.
  # Empty when the app is not installed; fails when the phone does not answer.
  ios_mark() {
    thrice xcrun devicectl device info apps --device "$1" --bundle-id "$bundle" --timeout 30 \
      --json-output "$cache/apps.json" >/dev/null 2>&1 || return 1
    node -e 'const a=require(process.argv[1]).result.apps; console.log(a[0]?.url ?? "")' "$cache/apps.json"
  }
  todo=()
  for id in "${ios_up[@]}"; do
    mark=$(ios_mark "$id") || { log "ios $id: its apps could not be read, next hour"; continue; }
    why=$(reason ios "$id" "$rt" "$mark")
    if [ -z "$why" ]; then log "ios $id: up to date (runtime $(short "$rt"), signing ends $(date -r "$(get "$id" expires)" '+%F'))"
    else log "ios $id: needs a build: $why"; todo+=("$id"); fi
  done
  if [ ${#todo[@]} -gt 0 ] && why=$(busy); then log "ios: Mac busy ($why), next hour"; todo=(); fi
  if [ ${#todo[@]} -gt 0 ]; then
    out="$logs/ios.log" dd="$cache/ios-derived-data" start=$(date +%s)
    # A new profile each build: free signing lasts 7 days from the profile's creation.
    for p in "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"/*.mobileprovision; do
      [ -f "$p" ] && security cms -D -i "$p" 2>/dev/null | grep -qF "<string>$APPLE_TEAM_ID.$bundle</string>" && rm "$p"
    done
    log "ios: build main $(short "$sha") (log $out)"
    if EXPO_NO_GIT_STATUS=1 bunx expo prebuild --clean --platform ios </dev/null >"$out" 2>&1; then
      ws=$(ls -d ios/*.xcworkspace) scheme=$(basename "$ws" .xcworkspace)
      built="$dd/Build/Products/Release-iphoneos/$scheme.app"
      for id in "${todo[@]}"; do
        # A build for each phone: -allowProvisioningDeviceRegistration adds that phone to the profile.
        # The second build only signs again.
        if EXPO_PUBLIC_API_URL="$EXPO_PUBLIC_API_URL" xcodebuild -workspace "$ws" -scheme "$scheme" -configuration Release \
            -destination "id=$id" -derivedDataPath "$dd" -allowProvisioningUpdates -allowProvisioningDeviceRegistration \
            CODE_SIGN_STYLE=Automatic DEVELOPMENT_TEAM="$APPLE_TEAM_ID" build >>"$out" 2>&1 \
          && thrice xcrun devicectl device install app --device "$id" "$built" >>"$out" 2>&1; then
          inside=$(cat "$built/EXUpdates.bundle/fingerprint" 2>/dev/null)
          [ "$inside" = "$rt" ] || log "ios $id: WARNING the build embeds runtime $inside, main has $rt"
          exp=$(security cms -D -i "$built/embedded.mobileprovision" | plutil -extract ExpirationDate raw -)
          exp=$(date -j -u -f '%Y-%m-%dT%H:%M:%SZ' "$exp" +%s)
          mark=$(ios_mark "$id")
          printf 'runtime=%s\nexpires=%s\nmark=%s\nsha=%s\n' "$rt" "$exp" "$mark" "$sha" >"$state/$id"
          log "ios $id: installed runtime $(short "$rt"), signing ends $(date -r "$exp" '+%F %R') ($(($(date +%s) - start))s)"
        else
          log "FAILED: ios $id build or install, see $out"; failed=1
        fi
      done
    else
      log "FAILED: ios prebuild, see $out"; failed=1
    fi
  fi
fi

# --- Android ---
if [ ${#android_up[@]} -gt 0 ]; then
  rt=$(runtime android) package=$(app_id android.package)
  [ -n "$rt" ] && [ -n "$package" ] || { log "FAILED: runtime or package of main, see $logs/install.log"; exit 1; }
  # The time of the last install of the package: another build in its place shows here.
  android_mark() {
    local d
    d=$(adb -s "$1" shell dumpsys package "$package") || return 1
    awk -F= '/^ *lastUpdateTime=/ { print $2; exit }' <<<"$d"
  }
  todo=()
  for pair in "${android_up[@]}"; do
    s=${pair%%=*} conn=${pair#*=}
    mark=$(android_mark "$conn") || { log "android $s: its apps could not be read, next hour"; continue; }
    why=$(reason android "$s" "$rt" "$mark")
    if [ -z "$why" ]; then log "android $s: up to date (runtime $(short "$rt"))"
    else log "android $s: needs a build: $why"; todo+=("$pair"); fi
  done
  if [ ${#todo[@]} -gt 0 ] && why=$(busy); then log "android: Mac busy ($why), next hour"; todo=(); fi
  if [ ${#todo[@]} -gt 0 ]; then
    out="$logs/android.log" start=$(date +%s)
    apk=android/app/build/outputs/apk/release/app-release.apk
    log "android: build main $(short "$sha") (log $out)"
    # The template signs the release build with its debug keystore: the same key on each build, so -r updates.
    if EXPO_NO_GIT_STATUS=1 bunx expo prebuild --clean --platform android </dev/null >"$out" 2>&1 \
      && (cd android && EXPO_PUBLIC_API_URL="$EXPO_PUBLIC_API_URL" ./gradlew assembleRelease) >>"$out" 2>&1; then
      inside=$(unzip -p "$apk" assets/fingerprint 2>/dev/null)
      [ "$inside" = "$rt" ] || log "android: WARNING the build embeds runtime $inside, main has $rt"
      for pair in "${todo[@]}"; do
        s=${pair%%=*} conn=${pair#*=}
        if adb -s "$conn" install -r "$apk" >>"$out" 2>&1; then
          printf 'runtime=%s\nmark=%s\nsha=%s\n' "$rt" "$(android_mark "$conn")" "$sha" >"$state/$s"
          log "android $s: installed runtime $(short "$rt") ($(($(date +%s) - start))s)"
        else
          log "FAILED: android $s install, see $out"; failed=1
        fi
      done
      (cd android && ./gradlew --stop) >/dev/null 2>&1
    else
      log "FAILED: android build, see $out"; failed=1
    fi
  fi
fi
exit "$failed"
