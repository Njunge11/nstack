import { asc } from "drizzle-orm";

import type { Db } from "@/server/db";
import { traced } from "@/server/tracing";

import { greetings } from "./schema";

export const { firstGreeting } = traced("hello.repo", {
  async firstGreeting(db: Db) {
    const [row] = await db
      .select()
      .from(greetings)
      .orderBy(asc(greetings.id))
      .limit(1);
    return row;
  },
});
