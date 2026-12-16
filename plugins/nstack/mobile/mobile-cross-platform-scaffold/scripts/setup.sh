#!/usr/bin/env bash
# Sets up a Mac to build and test the app on iOS and Android, and starts a simulator and an emulator.
# Safe to run again: each part is skipped when it is there.
# Ends with "OK", or with "YOU:" lines that only the user can do (Apple ID, sudo), then exits 1.
set -uo pipefail
here="$(dirname "$0")"
. "$here/env.sh"
step() { echo "== $1"; }
todo=()

command -v brew >/dev/null || { echo "YOU: install Homebrew from https://brew.sh, then run this again."; exit 1; }
command -v bun >/dev/null || { step "bun"; curl -fsSL https://bun.sh/install | bash; }
command -v maestro >/dev/null || { step "maestro"; curl -fsSL "https://get.maestro.mobile.dev" | bash; }

# --- Android ---
[ -n "$JAVA_HOME" ] || { step "JDK 17"; brew install --cask zulu@17; . "$here/env.sh"; }
command -v sdkmanager >/dev/null || { step "Android command-line tools"; brew install --cask android-commandlinetools; . "$here/env.sh"; }
mkdir -p "$ANDROID_HOME"
sdk() { sdkmanager --sdk_root="$ANDROID_HOME" "$@"; }
yes | sdk --licenses >/dev/null 2>&1 || true
arch=$([ "$(uname -m)" = arm64 ] && echo arm64-v8a || echo x86_64)
image=$(sdk --list 2>/dev/null | grep -oE "system-images;android-[0-9.]+;google_apis;$arch" | sort -u \
  | awk -F';' '{ sub("android-", "", $2); print $2, $0 }' | sort -V | tail -1 | cut -d' ' -f2)
api=$(echo "$image" | cut -d';' -f2)
for pkg in platform-tools emulator "platforms;$api" "$image"; do
  [ -d "$ANDROID_HOME/$(echo "$pkg" | tr ';' '/')" ] || { step "$pkg"; sdk "$pkg" >/dev/null; }
done
avd=$(emulator -list-avds 2>/dev/null | head -1)
[ -n "$avd" ] || { avd=scaffold; step "virtual device $avd"; echo no | avdmanager create avd -n "$avd" -k "$image" -d pixel_7 >/dev/null; }
if ! adb devices | grep -qE "\sdevice$"; then
  step "start emulator $avd"
  nohup emulator -avd "$avd" -no-window -no-audio -no-boot-anim >/tmp/emulator-$avd.log 2>&1 &
  adb wait-for-device
  until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do sleep 3; done
fi
android="$image on $(adb devices | awk 'NR==2{print $1}')"

# --- iOS ---
ios=""
if [ ! -d /Applications/Xcode.app ]; then
  todo+=("install Xcode from the App Store (it needs your Apple ID) and open it once.")
elif [ "$(xcode-select -p)" != /Applications/Xcode.app/Contents/Developer ]; then
  todo+=("run: sudo xcode-select -s /Applications/Xcode.app && sudo xcodebuild -license accept")
else
  xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1 || { step "Xcode first launch"; xcodebuild -runFirstLaunch; }
  xcrun simctl list runtimes | grep -q "^iOS" || { step "iOS Simulator runtime"; xcodebuild -downloadPlatform iOS; }
  command -v pod >/dev/null || { step "CocoaPods (SDK 58 builds iOS with it)"; brew install cocoapods; }
  udid=$(xcrun simctl list devices booted | grep -oE "[0-9A-F-]{36}" | head -1)
  if [ -z "$udid" ]; then
    udid=$(xcrun simctl list devices available | grep -E "^\s+iPhone" | grep -oE "[0-9A-F-]{36}" | tail -1)
    step "boot simulator"; xcrun simctl boot "$udid"
  fi
  xcrun simctl bootstatus "$udid" -b >/dev/null
  ios="$(xcrun simctl list devices booted | grep "$udid" | sed -E 's/^ +//; s/ \(.*//')"
fi

if [ ${#todo[@]} -gt 0 ]; then
  echo "Android is ready: $android"
  for t in "${todo[@]}"; do echo "YOU: $t"; done
  echo "Then run this script again."
  exit 1
fi
echo "OK: Android $android; iOS $ios; maestro $(maestro --version 2>/dev/null | tail -1)"
