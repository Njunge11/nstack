import Constants from "expo-constants";
import { hc } from "hono/client";

import type { AppType } from "@/server";

// The Worker of `bun run dev` runs on the computer that serves the app, port 8787.
const devHost = Constants.expoConfig?.hostUri?.split(":")[0];

export const apiUrl =
  process.env.EXPO_PUBLIC_API_URL ?? `http://${devHost ?? "localhost"}:8787`;

export const api = hc<AppType>(apiUrl);

// Each error of the API is an RFC 9457 problem: its title is the text the app shows.
export async function problemError(res: {
  status: number;
  json(): Promise<unknown>;
}) {
  const problem = (await res.json().catch(() => ({}))) as { title?: string };
  return new Error(problem.title ?? `Request failed (${res.status})`);
}
