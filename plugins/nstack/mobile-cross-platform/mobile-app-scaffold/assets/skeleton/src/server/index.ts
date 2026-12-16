import { Hono } from "hono";
import { requestId } from "hono/request-id";

import { hello } from "@/features/hello/routes";

import { withDb, type Env } from "./db";
import { onError } from "./errors";

const app = new Hono<Env>().use(requestId()).use(withDb).route("/hello", hello);

app.onError(onError);

export type AppType = typeof app;
export default app;
