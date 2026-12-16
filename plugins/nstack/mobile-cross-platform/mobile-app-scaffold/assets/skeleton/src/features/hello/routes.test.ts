import { testClient } from "hono/testing";
import { expect, test } from "vitest";

import { testApp } from "@/server/test-db";

import { hello } from "./routes";
import { greetings } from "./schema";

test("GET /hello returns the greeting of the database", async () => {
  const { app } = await testApp();
  const client = testClient(app.route("/hello", hello));

  const res = await client.hello.$get();

  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ text: "Hello from the database" });
});

test("GET /hello with no greeting returns a not-found problem", async () => {
  const { app, db } = await testApp();
  await db.delete(greetings);
  const client = testClient(app.route("/hello", hello));

  const res = await client.hello.$get();

  expect(res.status).toBe(404);
  expect(res.headers.get("Content-Type")).toBe("application/problem+json");
  expect(await res.json()).toEqual({
    type: "/problems/not-found",
    title: "Greeting not found",
    status: 404,
    instance: "/hello",
    requestId: res.headers.get("X-Request-Id"),
  });
});
