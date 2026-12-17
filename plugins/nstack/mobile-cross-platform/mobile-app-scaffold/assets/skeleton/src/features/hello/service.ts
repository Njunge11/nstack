import type { Db } from "@/server/db";
import { notFound } from "@/server/errors";
import { span } from "@/server/tracing";

import type { NewGreeting } from "./input";
import { addGreeting, firstGreeting } from "./repo";

export async function greeting(db: Db) {
  return span("hello.service.greeting", { db }, async () => {
    const row = await firstGreeting(db);
    if (!row) throw notFound("Greeting not found");
    return row.text;
  });
}

export async function add(db: Db, input: NewGreeting) {
  return span("hello.service.add", { db, input }, async () => {
    const row = await addGreeting(db, input);
    if (!row) throw new Error("The insert returned no row.");
    return row.text;
  });
}
