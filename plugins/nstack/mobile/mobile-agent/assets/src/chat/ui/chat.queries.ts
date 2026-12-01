import { useMutation } from "@tanstack/react-query"
import Constants from "expo-constants"
import * as Notifications from "expo-notifications"
import { parseResponse } from "hono/client"
import { api } from "@/api/client"

// The Expo push token of this device, or `undefined` when the person does not permit notifications.
async function registerForPushNotificationsAsync() {
  const { status: existingStatus } = await Notifications.getPermissionsAsync()
  let finalStatus = existingStatus
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync()
    finalStatus = status
  }
  if (finalStatus !== "granted") {
    return undefined
  }
  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data
}

// Sends the push token of this device to the Worker. The chat screen runs it one time, when it opens.
export function useRegisterPush() {
  return useMutation({
    mutationFn: async () => {
      const token = await registerForPushNotificationsAsync()
      return token === undefined ? null : parseResponse(api.chats["push-token"].$post({ json: { token } }))
    }
  })
}
