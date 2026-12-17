import { defineRelations } from "drizzle-orm";

import * as hello from "@/features/hello/schema";

// Every table, for db.query: a relational query is one SQL statement, so no query runs per row.
// A new feature adds its schema here, and its relations in the second argument of defineRelations.
export const relations = defineRelations({ ...hello });
