#!/usr/bin/env bash
# Checks the tools for a local Android build and a Maestro run. Prints the fix for each fault. Exits 1 on a fault.
fail=0
miss() { echo "FAIL $1"; echo "     fix: $2"; fail=1; }

command -v bun >/dev/null || miss "bun" "curl -fsSL https://bun.sh/install | bash"

java_major=$(java -version 2>&1 | sed -nE 's/.*version "([0-9]+).*/\1/p' | head -1)
[ "${java_major:-0}" -ge 17 ] || miss "JDK 17 or later (found: ${java_major:-none})" \
  "brew install --cask zulu@17, then export JAVA_HOME=/Library/Java/JavaVirtualMachines/zulu-17.jdk/Contents/Home"

[ -n "$ANDROID_HOME" ] && [ -d "$ANDROID_HOME" ] || miss "ANDROID_HOME" \
  "export ANDROID_HOME=\$HOME/Library/Android/sdk; export PATH=\$PATH:\$ANDROID_HOME/emulator:\$ANDROID_HOME/platform-tools"
command -v adb >/dev/null || miss "adb on PATH" "export PATH=\$PATH:\$ANDROID_HOME/platform-tools"
command -v emulator >/dev/null || miss "emulator on PATH" "export PATH=\$PATH:\$ANDROID_HOME/emulator"

if command -v emulator >/dev/null; then
  [ -n "$(emulator -list-avds 2>/dev/null)" ] || miss "an Android virtual device" \
    "Android Studio > Device Manager > Create device"
fi
if command -v adb >/dev/null; then
  adb devices | grep -qE "\sdevice$" || miss "a running emulator or phone" \
    "emulator -avd \$(emulator -list-avds | head -1) -no-window &"
fi

command -v maestro >/dev/null || miss "maestro" 'curl -fsSL "https://get.maestro.mobile.dev" | bash'

[ $fail -eq 0 ] && echo "OK: bun, JDK ${java_major}, Android SDK, a device, maestro"
exit $fail
