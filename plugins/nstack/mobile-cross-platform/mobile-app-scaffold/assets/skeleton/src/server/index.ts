import { Hono } from "hono";

import { hello } from "@/features/hello/routes";

import { withDb, type Env } from "./db";

const app = new Hono<Env>().use(withDb).route("/hello", hello);

export type AppType = typeof app;
export default app;
