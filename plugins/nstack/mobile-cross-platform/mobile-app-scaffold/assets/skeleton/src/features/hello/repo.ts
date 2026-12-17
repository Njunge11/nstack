import { asc } from "drizzle-orm";

import type { Db } from "@/server/db";
import { span } from "@/server/tracing";

import type { NewGreeting } from "./input";
import { greetings } from "./schema";

export async function firstGreeting(db: Db) {
  return span("hello.repo.firstGreeting", { db }, async () => {
    const [row] = await db
      .select()
      .from(greetings)
      .orderBy(asc(greetings.id))
      .limit(1);
    return row;
  });
}

export async function addGreeting(db: Db, input: NewGreeting) {
  return span("hello.repo.addGreeting", { db, input }, async () => {
    const [row] = await db.insert(greetings).values(input).returning();
    return row;
  });
}
