import NetInfo from "@react-native-community/netinfo"
import { focusManager, onlineManager, QueryClient } from "@tanstack/react-query"
import { useFocusEffect } from "expo-router"
import React from "react"
import { Platform } from "react-native"
import type { AppStateStatus } from "react-native"

export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60 * 1000 } } })

onlineManager.setEventListener((setOnline) => {
  return NetInfo.addEventListener((state) => {
    setOnline(!!state.isConnected)
  })
})

export function onAppStateChange(status: AppStateStatus) {
  if (Platform.OS !== "web") {
    focusManager.setFocused(status === "active")
  }
}

export function useRefreshOnFocus(feature: string) {
  const firstTimeRef = React.useRef(true)

  useFocusEffect(
    React.useCallback(() => {
      if (firstTimeRef.current) {
        firstTimeRef.current = false
        return
      }
      queryClient.refetchQueries({ queryKey: [feature], stale: true, type: "active" })
    }, [feature])
  )
}
