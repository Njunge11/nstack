import { asc } from "drizzle-orm";

import type { Db } from "@/server/db";
import { traced } from "@/server/tracing";

import type { NewGreeting } from "./input";
import { greetings } from "./schema";

export const { firstGreeting, addGreeting } = traced("hello.repo", {
  async firstGreeting(db: Db) {
    const [row] = await db
      .select()
      .from(greetings)
      .orderBy(asc(greetings.id))
      .limit(1);
    return row;
  },
  async addGreeting(db: Db, input: NewGreeting) {
    const [row] = await db.insert(greetings).values(input).returning();
    return row;
  },
});
