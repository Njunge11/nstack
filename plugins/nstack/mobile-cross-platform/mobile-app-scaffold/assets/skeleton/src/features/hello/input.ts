import { z } from "zod";

import type { greetings } from "./schema";

// The input rules of the feature: the phone checks them before it sends, the route checks them again.
// `satisfies` ties each rule to its column: a change of the table that breaks it fails `bun check`.
export const newGreeting = z.object({
  text: z.string().trim().min(1).max(200),
}) satisfies z.ZodType<Pick<typeof greetings.$inferInsert, "text">>;

export type NewGreeting = z.infer<typeof newGreeting>;
