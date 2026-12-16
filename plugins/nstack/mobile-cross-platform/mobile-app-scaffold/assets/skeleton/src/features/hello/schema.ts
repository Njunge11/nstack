import { pgTable, serial, text } from "drizzle-orm/pg-core";

export const greetings = pgTable("greetings", {
  id: serial("id").primaryKey(),
  text: text("text").notNull(),
});
