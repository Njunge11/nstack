import type { Db } from "@/server/db";

import { firstGreeting } from "./repo";

export async function greeting(db: Db) {
  const row = await firstGreeting(db);
  if (!row)
    throw new Error("The greetings table has no row: run the migrations.");
  return row.text;
}
