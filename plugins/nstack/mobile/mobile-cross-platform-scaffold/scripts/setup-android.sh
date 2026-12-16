#!/usr/bin/env bash
# Installs what a local Android build and a Maestro run need on macOS, then starts an emulator.
# Safe to run again: each part is skipped when it is there. Ends with "OK" or exits 1.
set -euo pipefail
. "$(dirname "$0")/android-env.sh"
step() { echo "== $1"; }

command -v brew >/dev/null || { echo "FAIL: Homebrew is missing. Install it from https://brew.sh, then run this again."; exit 1; }

command -v bun >/dev/null || { step "bun"; curl -fsSL https://bun.sh/install | bash; }

if [ -z "$JAVA_HOME" ]; then
  step "JDK 17 (the JDK that Expo's docs give)"
  brew install --cask zulu@17
  . "$(dirname "$0")/android-env.sh"
fi

command -v sdkmanager >/dev/null || { step "Android command-line tools"; brew install --cask android-commandlinetools; . "$(dirname "$0")/android-env.sh"; }

mkdir -p "$ANDROID_HOME"
sdk() { sdkmanager --sdk_root="$ANDROID_HOME" "$@"; }
yes | sdk --licenses >/dev/null 2>&1 || true

# The newest Google APIs image for this CPU, and its platform.
arch=$([ "$(uname -m)" = arm64 ] && echo arm64-v8a || echo x86_64)
image=$(sdk --list 2>/dev/null | grep -oE "system-images;android-[0-9.]+;google_apis;$arch" | sort -u \
  | awk -F';' '{ sub("android-", "", $2); print $2, $0 }' | sort -V | tail -1 | cut -d' ' -f2)
api=$(echo "$image" | cut -d';' -f2)
for pkg in platform-tools emulator "platforms;$api" "$image"; do
  dir="$ANDROID_HOME/$(echo "$pkg" | tr ';' '/')"
  [ -d "$dir" ] || { step "$pkg"; sdk "$pkg" >/dev/null; }
done

avd=$(emulator -list-avds 2>/dev/null | head -1)
if [ -z "$avd" ]; then
  avd=scaffold
  step "virtual device $avd"
  echo no | avdmanager create avd -n "$avd" -k "$image" -d pixel_7 >/dev/null
fi

if ! adb devices | grep -qE "\sdevice$"; then
  step "start $avd"
  nohup emulator -avd "$avd" -no-window -no-audio -no-boot-anim >/tmp/emulator-$avd.log 2>&1 &
  adb wait-for-device
  until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do sleep 3; done
fi

command -v maestro >/dev/null || { step "maestro"; curl -fsSL "https://get.maestro.mobile.dev" | bash; }

echo "OK: bun $(bun --version), JDK $(java -version 2>&1 | sed -nE 's/.*version "([0-9.]+).*/\1/p'), $image, device $(adb devices | awk 'NR==2{print $1}'), maestro $(maestro --version 2>/dev/null | tail -1)"
