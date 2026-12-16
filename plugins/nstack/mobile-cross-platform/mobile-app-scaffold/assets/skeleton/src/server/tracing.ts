import { tracing, type Span } from "cloudflare:workers";

const SECRET =
  /password|passcode|token|secret|authorization|cookie|api[-_]?key/i;

// Each function runs in a span named `<scope>.<name>`, with its input, its output and its error.
// A span opened inside it (another traced function, a query) nests under it.
export function traced<F extends Record<string, (...args: never[]) => unknown>>(
  scope: string,
  fns: F,
): F {
  const wrapped = Object.entries(fns).map(([name, fn]) => [
    name,
    (...args: never[]) =>
      tracing.enterSpan(`${scope}.${name}`, (span) => {
        span.setAttribute("input", toJson(args));
        try {
          const out = fn(...args);
          if (out instanceof Promise) {
            return out.then(
              (value: unknown) => ended(span, value),
              (error: unknown) => failed(span, error),
            );
          }
          return ended(span, out);
        } catch (error) {
          return failed(span, error);
        }
      }),
  ]);
  return Object.fromEntries(wrapped) as F;
}

function ended(span: Span, value: unknown) {
  span.setAttribute("output", toJson(value));
  return value;
}

function failed(span: Span, error: unknown): never {
  span.recordException(error instanceof Error ? error : String(error));
  span.setStatus({ code: "error", message: String(error) });
  throw error;
}

// Plain data as JSON. A secret becomes [redacted]; an object of a class (the db) becomes its class name.
export function toJson(value: unknown) {
  try {
    return (
      JSON.stringify(value, (key, v: unknown) => {
        if (key && SECRET.test(key)) return "[redacted]";
        if (v instanceof Date || v === null || typeof v !== "object") return v;
        const proto: unknown = Object.getPrototypeOf(v);
        if (Array.isArray(v) || proto === Object.prototype || proto === null) {
          return v;
        }
        return `[${(v as object).constructor.name}]`;
      }) ?? "undefined"
    );
  } catch {
    return "[unserializable]";
  }
}
