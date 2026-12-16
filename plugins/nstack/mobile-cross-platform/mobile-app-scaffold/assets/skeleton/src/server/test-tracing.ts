import { AsyncLocalStorage } from "node:async_hooks";

import type { Span } from "cloudflare:workers";

// The Workers tracing API in the tests (vitest.config.mts): it keeps each span in `spans`.
export type TestSpan = {
  name: string;
  parent?: TestSpan;
  attributes: Record<string, unknown>;
  exceptions: unknown[];
  status?: { code: string; message?: string };
};

export const spans: TestSpan[] = [];
const active = new AsyncLocalStorage<TestSpan>();

export const tracing = {
  enterSpan<T>(name: string, callback: (span: Span) => T): T {
    const span: TestSpan = {
      name,
      parent: active.getStore(),
      attributes: {},
      exceptions: [],
    };
    spans.push(span);
    const api: Span = {
      setAttribute(key, value) {
        span.attributes[key] = value;
        return api;
      },
      recordException(exception) {
        span.exceptions.push(exception);
      },
      setStatus(status) {
        span.status = status;
        return api;
      },
    };
    return active.run(span, () => callback(api));
  },
};
