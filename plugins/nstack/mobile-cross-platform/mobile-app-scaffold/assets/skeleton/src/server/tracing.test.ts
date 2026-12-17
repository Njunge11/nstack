import { beforeEach, expect, test } from "vitest";

import { spans } from "./test-tracing";
import { span } from "./tracing";

class Db {}

async function inner(name: string, password: string) {
  return span("t.inner", { name, password }, async () => ({
    greeting: `Hi ${name}`,
    token: "t-1",
  }));
}

async function outer(db: Db, name: string) {
  return span("t.outer", { db, name }, async () => inner(name, "p-1"));
}

async function fails() {
  return span("t.fails", {}, async () => {
    throw new Error("boom");
  });
}

beforeEach(() => {
  spans.length = 0;
});

test("a span keeps the output and records the input and the output", async () => {
  expect(await inner("Ann", "p-1")).toEqual({
    greeting: "Hi Ann",
    token: "t-1",
  });

  expect(spans[0]).toMatchObject({
    name: "t.inner",
    attributes: {
      input: '{"name":"Ann","password":"[redacted]"}',
      output: '{"greeting":"Hi Ann","token":"[redacted]"}',
    },
  });
});

test("a span inside another nests under it, and a class instance is named", async () => {
  await outer(new Db(), "Ann");

  const [first, second] = spans;
  expect(first).toMatchObject({ name: "t.outer", parent: undefined });
  expect(first?.attributes.input).toBe('{"db":"[Db]","name":"Ann"}');
  expect(second).toMatchObject({ name: "t.inner", parent: first });
});

test("an error is recorded on the span and still thrown", async () => {
  await expect(fails()).rejects.toThrow("boom");

  expect(spans[0]).toMatchObject({
    name: "t.fails",
    status: { code: "error", message: "Error: boom" },
  });
  expect(spans[0]?.exceptions).toHaveLength(1);
});
