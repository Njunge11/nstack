#!/usr/bin/env bash
# Sets up a Mac to build and test the app, and starts a simulator (ios) and an emulator (android).
#   bash setup.sh ios | bash setup.sh android | bash setup.sh ios android
# Safe to run again: each part is skipped when it is there.
# Ends with "OK: ..." only when each device that it starts is up. Otherwise it ends with "YOU:" lines
# that only the user can do (Apple ID, sudo), or with "FAILED: ...", and exits 1.
# A "PAIR: ..." line names a phone that this Mac cannot install on yet. It stops nothing.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
. "$here/env.sh"
. "$here/phones.sh"
for platform in "$@"; do [[ "$platform" =~ ^(ios|android)$ ]] || { echo "FAILED: unknown platform $platform"; exit 1; }; done
[ $# -gt 0 ] || { echo "FAILED: name the platforms: setup.sh ios, setup.sh android, or setup.sh ios android"; exit 1; }
platforms=" $* "
wants() { [[ "$platforms" == *" $1 "* ]]; }
started="$HOME/Library/Caches/mobile-scaffold/started" # what this script started, for stop-devices.sh
mkdir -p "$(dirname "$started")"
step() { echo "== $1"; }
fail() { echo "FAILED: $1"; exit 1; }
todo=()

# Prints what the user must do before Xcode works, or nothing. An Xcode that works is accepted wherever it is.
check_xcode() {
  local dev found app
  dev=$(xcode-select -p 2>/dev/null)
  if [[ "$dev" == *.app/Contents/Developer ]] && [ -d "$dev" ]; then
    xcodebuild -license check >/dev/null 2>&1 || echo "run: sudo xcodebuild -license accept"
    return
  fi
  found=$(mdfind "kMDItemCFBundleIdentifier == 'com.apple.dt.Xcode'" 2>/dev/null | grep -v '/\.Trash/')
  app=$(grep -m1 '^/Applications/' <<<"$found" || head -1 <<<"$found")
  if [ -z "$app" ]; then
    echo "install Xcode from the App Store (it needs your Apple ID) and open it once."
  elif [[ "$app" == /Applications/* ]]; then
    echo "run: sudo xcode-select -s $(printf %q "$app") && sudo xcodebuild -license accept"
  else
    echo "run: mv $(printf %q "$app") /Applications/ && sudo xcode-select -s $(printf %q "/Applications/${app##*/}") && sudo xcodebuild -license accept"
  fi
}

command -v brew >/dev/null || { echo "YOU: install Homebrew from https://brew.sh, then run this again."; exit 1; }
command -v bun >/dev/null || { step "bun"; brew install bun || fail "bun"; } # with brew: it is on the PATH of each shell
command -v node >/dev/null || { step "node"; brew install node || fail "node"; }
command -v betterleaks >/dev/null || { step "betterleaks"; brew install betterleaks || fail "betterleaks"; } # the secret scan of each commit
[ -n "$JAVA_HOME" ] || { step "JDK 17 (Maestro and Gradle run on it)"; brew install --cask zulu@17 || fail "JDK 17"; . "$here/env.sh"; }
command -v maestro >/dev/null || { step "maestro"; curl -fsSL "https://get.maestro.mobile.dev" | bash || fail "maestro"; }

sdk() { sdkmanager --sdk_root="$ANDROID_HOME" "$@"; }
install() {
  for pkg in "$@"; do
    [ -d "$ANDROID_HOME/$(echo "$pkg" | tr ';' '/')" ] || { step "$pkg"; sdk "$pkg" >/dev/null || fail "sdkmanager $pkg"; }
  done
}
prop() { adb -s "$serial" shell getprop "$1" 2>/dev/null | tr -d '\r'; }

setup_android() {
  command -v sdkmanager >/dev/null || { step "Android command-line tools"; brew install --cask android-commandlinetools || fail "Android command-line tools"; . "$here/env.sh"; }
  mkdir -p "$ANDROID_HOME"
  yes | sdk --licenses >/dev/null 2>&1 || true
  install platform-tools emulator
  pgrep -qx adb || echo "adb" >>"$started"
  avd=$(emulator -list-avds 2>/dev/null | head -1)
  if [ -z "$avd" ]; then
    # The image (about 2 GB) is needed only to make the virtual device: the highest API level for this CPU.
    arch=$([ "$(uname -m)" = arm64 ] && echo arm64-v8a || echo x86_64)
    image=$(sdk --list 2>/dev/null | grep -oE "system-images;android-[0-9.]+;google_apis;$arch" | sort -u -t';' -k2,2V | tail -1)
    [ -n "$image" ] || fail "sdkmanager --list has no google_apis image for $arch"
    install "platforms;$(echo "$image" | cut -d';' -f2)" "$image"
    avd=scaffold
    step "virtual device $avd ($image)"
    # avdmanager looks for the image next to its own folder (Homebrew's), so it is told where the SDK is.
    echo no | AVDMANAGER_OPTS="-Dcom.android.sdkmanager.toolsdir=$ANDROID_HOME/cmdline-tools/latest" \
      avdmanager create avd -n "$avd" -k "$image" -d pixel_7 >/dev/null || fail "avdmanager create avd $avd"
  fi
  # Always an emulator: a phone that adb is connected to is never the test device.
  serial=$(adb devices | awk '/^emulator-/ && $2=="device" {print $1; exit}')
  if [ -z "$serial" ]; then
    port=5554
    while adb devices | grep -q "^emulator-${port}[[:space:]]"; do port=$((port + 2)); done
    serial="emulator-$port"
    step "start emulator $avd as $serial"
    nohup emulator -avd "$avd" -port "$port" -no-window -no-audio -no-boot-anim >"/tmp/emulator-$avd.log" 2>&1 &
    pid=$!
    until [ "$(adb -s "$serial" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do
      kill -0 "$pid" 2>/dev/null || fail "the emulator stopped: see /tmp/emulator-$avd.log"
      sleep 3
    done
    echo "emulator $serial $pid" >>"$started" # the launcher becomes the qemu process: same pid
  fi
  avd=$(prop ro.boot.qemu.avd_name)
  [ -n "$avd" ] || fail "the emulator $serial gives no name"
  ready+=("Android $(prop ro.build.version.release) emulator $avd on $serial")
}

setup_ios() {
  xcode=$(check_xcode)
  [ -z "$xcode" ] || { todo+=("$xcode"); return; }
  xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1 || { step "Xcode first launch"; xcodebuild -runFirstLaunch || fail "xcodebuild -runFirstLaunch"; }
  xcrun simctl list runtimes | grep -q "^iOS" || { step "iOS Simulator runtime (about 8 GB)"; xcodebuild -downloadPlatform iOS || fail "xcodebuild -downloadPlatform iOS"; }
  command -v pod >/dev/null || { step "CocoaPods (SDK 58 builds iOS with it)"; brew install cocoapods || fail "CocoaPods"; }
  udid=$(xcrun simctl list devices booted | grep -oE "[0-9A-F-]{36}" | head -1)
  if [ -z "$udid" ]; then
    udid=$(xcrun simctl list devices available | grep -E "^\s+iPhone" | grep -oE "[0-9A-F-]{36}" | tail -1)
    [ -n "$udid" ] || fail "no iPhone simulator in xcrun simctl list devices available"
    step "boot simulator"
    xcrun simctl boot "$udid" || fail "xcrun simctl boot $udid"
    echo "simulator $udid" >>"$started"
  fi
  xcrun simctl bootstatus "$udid" -b >/dev/null || fail "the simulator $udid did not start"
  local name
  name=$(xcrun simctl list devices booted | grep "$udid" | sed -E 's/^ +//; s/ \(.*//')
  [ -n "$name" ] || fail "no iOS simulator is up"
  ready+=("iOS $name ($udid)")
}

# A phone that is not paired yet: the agent shows the user how, and goes on.
unpaired() {
  local s
  if [ "$1" = ios ]; then
    [ -n "$(paired_iphones)" ] && [ -n "$(mac_team)" ] && return 1
  else
    for s in $(paired_androids); do android_serial "$s" >/dev/null && return 1; done
  fi
  return 0
}

ready=()
wants android && setup_android
wants ios && setup_ios
wants android && unpaired android && echo "PAIR: Android"
wants ios && [ ${#todo[@]} -eq 0 ] && unpaired ios && echo "PAIR: iPhone"
if [ ${#todo[@]} -gt 0 ]; then
  for t in ${ready[@]+"${ready[@]}"}; do echo "ready: $t"; done
  for t in "${todo[@]}"; do echo "YOU: $t"; done
  echo "Then run this script again."
  exit 1
fi
echo "OK: $(printf '%s; ' "${ready[@]}")maestro $(maestro --version 2>/dev/null | tail -1)"
