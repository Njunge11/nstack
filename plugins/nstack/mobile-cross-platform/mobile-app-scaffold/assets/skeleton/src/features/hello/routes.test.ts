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

test("POST /hello adds the greeting, trimmed", async () => {
  const { app, db } = await testApp();
  const client = testClient(app.route("/hello", hello));

  const res = await client.hello.$post({ json: { text: "  Hi there  " } });

  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({ text: "Hi there" });
  const rows = await db.select({ text: greetings.text }).from(greetings);
  expect(rows).toEqual([
    { text: "Hello from the database" },
    { text: "Hi there" },
  ]);
});

test("POST /hello with an empty text returns an invalid-input problem and adds nothing", async () => {
  const { app, db } = await testApp();
  const client = testClient(app.route("/hello", hello));

  const res = await client.hello.$post({ json: { text: "   " } });

  expect(res.status).toBe(422);
  expect(res.headers.get("Content-Type")).toBe("application/problem+json");
  expect(await res.json()).toMatchObject({
    type: "/problems/invalid-input",
    status: 422,
    errors: [{ pointer: "#/text", detail: expect.any(String) }],
  });
  expect(await db.$count(greetings)).toBe(1);
});

test("POST /hello with a body that is not JSON returns a bad-request problem", async () => {
  const { app } = await testApp();

  const res = await app.route("/hello", hello).request("/hello", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not json",
  });

  expect(res.status).toBe(400);
  expect(res.headers.get("Content-Type")).toBe("application/problem+json");
});
