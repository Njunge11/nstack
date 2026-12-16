import type { Db } from "@/server/db";
import { notFound } from "@/server/errors";
import { traced } from "@/server/tracing";

import type { NewGreeting } from "./input";
import { addGreeting, firstGreeting } from "./repo";

export const { greeting, add } = traced("hello.service", {
  async greeting(db: Db) {
    const row = await firstGreeting(db);
    if (!row) throw notFound("Greeting not found");
    return row.text;
  },
  async add(db: Db, input: NewGreeting) {
    const row = await addGreeting(db, input);
    if (!row) throw new Error("The insert returned no row.");
    return row.text;
  },
});
