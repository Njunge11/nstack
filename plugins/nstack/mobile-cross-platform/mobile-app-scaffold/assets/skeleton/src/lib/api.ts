import Constants from "expo-constants";
import { hc, type ClientResponse, type parseResponse } from "hono/client";

import type { AppType } from "@/server";

// The Worker of `bun run dev` runs on the computer that serves the app, port 8787.
const devHost = Constants.expoConfig?.hostUri?.split(":")[0];

const apiUrl =
  process.env.EXPO_PUBLIC_API_URL ?? `http://${devHost ?? "localhost"}:8787`;

// Each error of the API is an RFC 9457 problem: its title is the text the app shows, and
// `fields` holds the message of each invalid field, by its name.
export class ProblemError extends Error {
  constructor(
    title: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(title);
  }
}

// No answer at all (no network, the server down) becomes a ProblemError too, so a screen
// shows every failure the same way.
async function fetchOrProblem(input: RequestInfo | URL, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch {
    throw new ProblemError("Can't reach the server. Check your connection.");
  }
}

export const api = hc<AppType>(apiUrl, { fetch: fetchOrProblem });

// Each call of data.ts goes through here: an answer that is not ok throws a ProblemError, and
// an ok answer gives its body, typed as Hono's own parseResponse types it.
export async function call<R extends ClientResponse<unknown>>(
  request: Promise<R>,
) {
  const res = await request;
  if (!res.ok) throw await problemError(res);
  return (await res.json()) as Awaited<ReturnType<typeof parseResponse<R>>>;
}

async function problemError(res: { status: number; json(): Promise<unknown> }) {
  const problem = (await res.json().catch(() => ({}))) as {
    title?: string;
    errors?: { detail: string; pointer: string }[];
  };
  const fields = Object.fromEntries(
    (problem.errors ?? []).map((e) => [
      e.pointer.replace(/^#\//, ""),
      e.detail,
    ]),
  );
  return new ProblemError(
    problem.title ?? `Request failed (${res.status})`,
    fields,
  );
}
