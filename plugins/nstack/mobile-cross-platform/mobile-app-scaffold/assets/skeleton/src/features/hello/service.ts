import type { Db } from "@/server/db";
import { notFound } from "@/server/errors";

import { firstGreeting } from "./repo";

export async function greeting(db: Db) {
  const row = await firstGreeting(db);
  if (!row) throw notFound("Greeting not found");
  return row.text;
}
