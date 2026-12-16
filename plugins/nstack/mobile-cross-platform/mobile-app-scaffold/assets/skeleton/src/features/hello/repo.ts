import { asc } from "drizzle-orm";

import type { Db } from "@/server/db";

import { greetings } from "./schema";

export async function firstGreeting(db: Db) {
  const [row] = await db
    .select()
    .from(greetings)
    .orderBy(asc(greetings.id))
    .limit(1);
  return row;
}
