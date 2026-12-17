import { InvalidInput, type Issue } from "./errors";

// The third argument of each zValidator in a route. A failure throws, so onError answers with a
// 422 problem, and the route's own response types stay intact for the app.
export function rejectInvalid(
  result: { success: true } | { success: false; error: { issues: Issue[] } },
) {
  if (!result.success) throw new InvalidInput(result.error.issues);
}
