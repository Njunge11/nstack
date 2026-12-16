import { beforeEach, expect, test } from "vitest";

import { spans } from "./test-tracing";
import { traced } from "./tracing";

class Db {}

const { inner, outer, fails } = traced("t", {
  async inner(input: { name: string; password: string }) {
    return { greeting: `Hi ${input.name}`, token: "t-1" };
  },
  async outer(db: Db, name: string) {
    return inner({ name, password: "p-1" });
  },
  async fails() {
    throw new Error("boom");
  },
});

beforeEach(() => {
  spans.length = 0;
});

test("a traced function keeps its output and records its input and output", async () => {
  expect(await inner({ name: "Ann", password: "p-1" })).toEqual({
    greeting: "Hi Ann",
    token: "t-1",
  });

  expect(spans[0]).toMatchObject({
    name: "t.inner",
    attributes: {
      input: '[{"name":"Ann","password":"[redacted]"}]',
      output: '{"greeting":"Hi Ann","token":"[redacted]"}',
    },
  });
});

test("a traced call inside another nests under it, and a class instance is named", async () => {
  await outer(new Db(), "Ann");

  const [first, second] = spans;
  expect(first).toMatchObject({ name: "t.outer", parent: undefined });
  expect(first?.attributes.input).toBe('["[Db]","Ann"]');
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
