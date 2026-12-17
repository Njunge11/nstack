# shellcheck shell=bash
# The phones that this Mac can install an app on. setup.sh and phone-sync.sh source it after env.sh.

# The UDID of each iPhone that Xcode paired.
paired_iphones() {
  local json
  json=$(mktemp)
  xcrun devicectl list devices --json-output "$json" >/dev/null 2>&1 \
    && node -e 'for (const d of JSON.parse(require("fs").readFileSync(process.argv[1])).result.devices)
      if (d.hardwareProperties?.reality === "physical" && d.hardwareProperties?.platform === "iOS") console.log(d.hardwareProperties.udid)' "$json"
  rm -f "$json"
}
# The team of the Mac's "Apple Development" certificate, which signs the app for an iPhone.
mac_team() { security find-certificate -c "Apple Development" -p 2>/dev/null | openssl x509 -noout -subject 2>/dev/null | sed -n 's/.*OU *= *\([A-Z0-9]*\).*/\1/p'; }
# The serial of each Android phone on the Wi-Fi with wireless debugging on: adb-<serial>-<random> in `adb mdns services`.
paired_androids() {
  command -v adb >/dev/null || return 0
  adb mdns services | awk '$2 ~ /_adb-tls-connect/ {sub(/^adb-/, "", $1); sub(/-[^-]*$/, "", $1); print $1}' | sort -u
}
# The adb name of that phone, connected; fails when this Mac is not paired with it.
android_serial() {
  local s="$1" addr
  adb devices | awk -v s="$s" '$2=="device" && ($1==s || index($1, "adb-" s "-")==1) {print $1; exit}' | grep . && return
  addr=$(adb mdns services | awk -v s="$s" 'index($1, "adb-" s "-")==1 && $2 ~ /_adb-tls-connect/ {print $3; exit}')
  [ -n "$addr" ] && adb connect "$addr" | grep -q connected && echo "$addr"
}
