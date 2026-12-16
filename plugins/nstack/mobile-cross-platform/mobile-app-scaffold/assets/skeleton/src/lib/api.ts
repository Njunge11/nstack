import Constants from "expo-constants";
import { hc } from "hono/client";

import type { AppType } from "@/server";

// The Worker of `bun run dev` runs on the computer that serves the app, port 8787.
const devHost = Constants.expoConfig?.hostUri?.split(":")[0];

export const apiUrl =
  process.env.EXPO_PUBLIC_API_URL ?? `http://${devHost ?? "localhost"}:8787`;

export const api = hc<AppType>(apiUrl);
