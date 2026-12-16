import { Hono } from "hono";

import type { Env } from "@/server/db";
import { validate } from "@/server/validate";

import { newGreeting } from "./input";
import { add, greeting } from "./service";

export const hello = new Hono<Env>()
  .get("/", async (c) => c.json({ text: await greeting(c.var.db) }))
  .post("/", validate("json", newGreeting), async (c) =>
    c.json({ text: await add(c.var.db, c.req.valid("json")) }, 201),
  );
