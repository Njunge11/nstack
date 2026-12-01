import type { ConfigContext, ExpoConfig } from "expo/config"

// The build of the end-to-end tests calls the Worker of the run over HTTP.
// Only a build with `EXPO_PUBLIC_E2E=1` permits HTTP.
const e2ePlugins: ExpoConfig["plugins"] = [["expo-build-properties", { android: { usesCleartextTraffic: true } }]]

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? "",
  slug: config.slug ?? "",
  plugins: [...(config.plugins ?? []), ...(process.env.EXPO_PUBLIC_E2E === "1" ? e2ePlugins : [])]
})
