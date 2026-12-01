import { useNavigation } from "expo-router"
import { useEffect, useState } from "react"
import type { SearchBarProps } from "react-native-screens"

export function useSearch(options: SearchBarProps = {}) {
  const [search, setSearch] = useState("")
  const navigation = useNavigation()

  useEffect(() => {
    const headerSearchBarOptions: SearchBarProps = {
      ...options,
      onChangeText(e) { setSearch(e.nativeEvent.text); options.onChangeText?.(e) },
      onSearchButtonPress(e) { setSearch(e.nativeEvent.text); options.onSearchButtonPress?.(e) },
      onCancelButtonPress(e) { setSearch(""); options.onCancelButtonPress?.(e) }
    }
    navigation.setOptions({ headerShown: true, headerSearchBarOptions })
  }, [options, navigation])

  return search
}

export function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
