import { Hono } from "hono";

import type { Env } from "@/server/db";

import { greeting } from "./service";

export const hello = new Hono<Env>().get("/", async (c) =>
  c.json({ text: await greeting(c.var.db) }),
);
