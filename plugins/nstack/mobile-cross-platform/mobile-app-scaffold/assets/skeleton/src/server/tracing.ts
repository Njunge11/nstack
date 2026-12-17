import { tracing } from "cloudflare:workers";

const SECRET =
  /password|passcode|token|secret|authorization|cookie|api[-_]?key/i;

// Runs `work` in a span with this name, and records its input, its output and its error.
// A span opened inside it (another service or repo function, a query) nests under it.
export async function span<T>(
  name: string,
  input: Record<string, unknown>,
  work: () => Promise<T>,
): Promise<T> {
  return tracing.enterSpan(name, async (current) => {
    current.setAttribute("input", toJson(input));
    try {
      const output = await work();
      current.setAttribute("output", toJson(output));
      return output;
    } catch (error) {
      current.recordException(error instanceof Error ? error : String(error));
      current.setStatus({ code: "error", message: String(error) });
      throw error;
    }
  });
}

// Plain data as JSON. A secret becomes [redacted]; an object of a class (the db) becomes its class name.
function toJson(value: unknown) {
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
