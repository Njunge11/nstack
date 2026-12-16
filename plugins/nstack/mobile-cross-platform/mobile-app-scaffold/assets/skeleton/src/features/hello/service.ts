import type { Db } from "@/server/db";
import { notFound } from "@/server/errors";
import { traced } from "@/server/tracing";

import { firstGreeting } from "./repo";

export const { greeting } = traced("hello.service", {
  async greeting(db: Db) {
    const row = await firstGreeting(db);
    if (!row) throw notFound("Greeting not found");
    return row.text;
  },
});
