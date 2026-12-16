#!/usr/bin/env bash
# Stops what setup.sh started (the emulator, the simulator, the adb server) and the Gradle daemon.
# A device that was up before setup.sh stays up. Run it in the app folder.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
. "$here/env.sh"
started="$HOME/Library/Caches/mobile-scaffold/started"
gone() { for _ in $(seq "$2"); do kill -0 "$1" 2>/dev/null || return 0; sleep 1; done; return 1; }

if [ -f "$started" ]; then
  while read -r kind id pid <&3; do
    case "$kind" in
      emulator)
        # Only the emulator process that setup.sh started: the pid can belong to another process by now.
        ps -p "$pid" -o command= 2>/dev/null | grep -q qemu || continue
        echo "== stop emulator $id"
        adb -s "$id" emu kill >/dev/null 2>&1
        gone "$pid" 30 || { kill "$pid"; gone "$pid" 10 || kill -9 "$pid"; } # adb emu kill returns before the emulator ends
        ;;
      simulator)
        xcrun simctl list devices booted | grep -q "$id" && { echo "== stop simulator $id"; xcrun simctl shutdown "$id"; }
        ;;
      adb) stop_adb=1 ;;
    esac
  done 3<"$started"
  [ -n "${stop_adb:-}" ] && { echo "== stop adb server"; adb kill-server; }
  rm "$started"
fi
[ -d android ] && { echo "== stop Gradle daemon"; (cd android && ./gradlew --stop >/dev/null); }
echo "OK: stopped"
