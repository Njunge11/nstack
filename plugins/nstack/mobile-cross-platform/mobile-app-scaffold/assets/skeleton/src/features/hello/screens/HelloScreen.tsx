import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ProblemError } from "@/lib/api";
import { colors, space, type } from "@/theme";

import { useAddGreeting, useGreeting } from "../data";
import { newGreeting } from "../input";

export function HelloScreen() {
  const greeting = useGreeting();
  const add = useAddGreeting();
  const [text, setText] = useState("");
  const [fieldError, setFieldError] = useState<string>();

  // The phone checks the rules first; the server checks them again and may send its own field errors.
  const submit = () => {
    const checked = newGreeting.safeParse({ text });
    if (!checked.success) {
      setFieldError(checked.error.issues[0]?.message);
      return;
    }
    setFieldError(undefined);
    add.mutate(checked.data, {
      onSuccess: () => setText(""),
      onError: (error) => {
        if (error instanceof ProblemError) setFieldError(error.fields.text);
      },
    });
  };

  return (
    <View style={styles.page}>
      {greeting.isPending ? (
        <ActivityIndicator />
      ) : (
        <Text style={type.title}>
          {greeting.data?.text ?? greeting.error?.message}
        </Text>
      )}
      <TextInput
        accessibilityLabel="New greeting"
        value={text}
        onChangeText={setText}
        style={styles.input}
      />
      {fieldError ? <Text>{fieldError}</Text> : null}
      <Pressable role="button" disabled={add.isPending} onPress={submit}>
        <Text>Add greeting</Text>
      </Pressable>
      {add.data ? <Text>{`Added: ${add.data.text}`}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space["space-3"],
    padding: space["space-6"],
    backgroundColor: colors.page,
  },
  input: {
    alignSelf: "stretch",
    borderWidth: StyleSheet.hairlineWidth,
    padding: space["space-3"],
  },
});
