// An Android release build refuses plain HTTP. This lets it call http://localhost only,
// so the Maestro test of a release build reaches the Worker of `bun run api`.
const fs = require("node:fs");
const path = require("node:path");

const { withDangerousMod } = require("expo/config-plugins");

const files = {
  "AndroidManifest.xml": `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
  <application android:networkSecurityConfig="@xml/network_security_config" />
</manifest>
`,
  "res/xml/network_security_config.xml": `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">localhost</domain>
  </domain-config>
</network-security-config>
`,
};

module.exports = (config) =>
  withDangerousMod(config, [
    "android",
    (config) => {
      const release = path.join(
        config.modRequest.platformProjectRoot,
        "app/src/release",
      );
      for (const [name, text] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(path.join(release, name)), {
          recursive: true,
        });
        fs.writeFileSync(path.join(release, name), text);
      }
      return config;
    },
  ]);
