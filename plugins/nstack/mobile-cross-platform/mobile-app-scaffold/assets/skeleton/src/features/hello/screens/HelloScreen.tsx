import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { colors, type } from "@/theme";

import { useGreeting } from "../data";

export function HelloScreen() {
  const greeting = useGreeting();
  return (
    <View style={styles.page}>
      {greeting.isPending ? (
        <ActivityIndicator />
      ) : (
        <Text style={type.title}>
          {greeting.data?.text ?? greeting.error?.message}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.page,
  },
});
