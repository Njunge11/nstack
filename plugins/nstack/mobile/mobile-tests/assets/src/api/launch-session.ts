import { getSetCookie, storageAdapter } from "@better-auth/expo/client"
import * as SecureStore from "expo-secure-store"
import { Platform } from "react-native"
import { LaunchArguments } from "react-native-launch-arguments"

// A flow gives its session to the app as the launch argument `session`.
// Only a build with `EXPO_PUBLIC_E2E=1` reads it: a store build takes no session from outside.
export const readLaunchSession = (storagePrefix: string) => {
  if (process.env.EXPO_PUBLIC_E2E !== "1" || Platform.OS === "web") {
    return
  }
  const { session } = LaunchArguments.value<{ session?: string }>()
  if (session) {
    storageAdapter(SecureStore).setItem(`${storagePrefix}_cookie`, getSetCookie(session))
  }
}
