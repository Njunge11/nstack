#!/usr/bin/env bash
# Installs what a local iOS Simulator build and a Maestro run need on macOS, then boots a simulator.
# Safe to run again. Ends with "OK" or with a "YOU:" line that the user must do, then exits 1.
set -euo pipefail
. "$(dirname "$0")/android-env.sh"
step() { echo "== $1"; }
you() { echo "YOU: $1"; exit 1; }

[ -d /Applications/Xcode.app ] || you "install Xcode from the App Store (it needs your Apple ID), open it once, then run this again."
[ "$(xcode-select -p)" = /Applications/Xcode.app/Contents/Developer ] || you "run: sudo xcode-select -s /Applications/Xcode.app && sudo xcodebuild -license accept"
xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1 || { step "Xcode first launch"; xcodebuild -runFirstLaunch; }

xcrun simctl list runtimes | grep -q "^iOS" || { step "iOS Simulator runtime"; xcodebuild -downloadPlatform iOS; }

command -v bun >/dev/null || { step "bun"; curl -fsSL https://bun.sh/install | bash; }
command -v pod >/dev/null || { step "CocoaPods (SDK 58 builds iOS with CocoaPods)"; brew install cocoapods; }
command -v maestro >/dev/null || { step "maestro"; curl -fsSL "https://get.maestro.mobile.dev" | bash; }

udid=$(xcrun simctl list devices booted | grep -oE "[0-9A-F-]{36}" | head -1 || true)
if [ -z "$udid" ]; then
  udid=$(xcrun simctl list devices available | grep -E "^\s+iPhone" | grep -oE "[0-9A-F-]{36}" | tail -1)
  step "boot simulator $udid"
  xcrun simctl boot "$udid"
fi
xcrun simctl bootstatus "$udid" -b >/dev/null

echo "OK: $(xcodebuild -version | head -1), simulator $(xcrun simctl list devices booted | grep -E "$udid" | sed -E 's/^ +//; s/ \(.*//'), maestro $(maestro --version 2>/dev/null | tail -1)"
