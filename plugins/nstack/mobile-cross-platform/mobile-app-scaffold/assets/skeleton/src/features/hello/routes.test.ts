import { testClient } from "hono/testing";
import { expect, test } from "vitest";

import { testApp } from "@/server/test-db";

import { hello } from "./routes";

test("GET /hello returns the greeting of the database", async () => {
  const { app } = await testApp();
  const client = testClient(app.route("/hello", hello));

  const res = await client.hello.$get();

  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ text: "Hello from the database" });
});
