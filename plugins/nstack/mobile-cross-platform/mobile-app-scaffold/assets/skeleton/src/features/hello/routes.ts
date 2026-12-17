import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";

import type { Env } from "@/server/db";
import { rejectInvalid } from "@/server/validate";

import { newGreeting } from "./input";
import { add, greeting } from "./service";

export const hello = new Hono<Env>()
  .get("/", async (c) => c.json({ text: await greeting(c.var.db) }))
  .post("/", zValidator("json", newGreeting, rejectInvalid), async (c) =>
    c.json({ text: await add(c.var.db, c.req.valid("json")) }, 201),
  );
