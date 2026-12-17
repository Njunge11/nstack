# Backend

| Layer | Its one job |
|---|---|
| `routes.ts` | Read the input with `zValidator`, call one service function, answer. Never catch. |
| `service.ts` | The rules: decide, throw `AppError` for an expected failure, own the transaction. |
| `repo.ts` | The queries of its own feature's tables. |

A function that needs "and" in its name does two jobs: split it.

## Queries

- **One query for many rows, never one per row.** Rows with their related rows: a relational query, which is one SQL statement. Rows by a list of ids: `inArray`. Many inserts: one `values([...])`.

  ```ts
  db.query.budgets.findMany({ where: { userId }, with: { categories: true } })
  ```

  Each relation is declared in `src/server/relations.ts`:

  ```ts
  export const relations = defineRelations({ ...hello, ...budgets }, (r) => ({
    budgets: { categories: r.many.categories() },
    categories: { budget: r.one.budgets({ from: r.categories.budgetId, to: r.budgets.id }) },
  }))
  ```
- **Writes that belong together run in one transaction**, in the service. Pass `tx` to each repo function: a transaction is a `Db`. Inside, never use `db`. A thrown error rolls back every write.

  ```ts
  export async function move(db: Db, userId: string, input: Move) {
    return span("budget.service.move", { db, userId, input }, async () =>
      db.transaction(async (tx) => {
        await repo.withdraw(tx, userId, input.from, input.amount)
        await repo.deposit(tx, userId, input.to, input.amount)
      }),
    )
  }
  ```
- **A user's rows:** each repo query filters by `userId`.
- **Drizzle's builder first:** `onConflictDoUpdate({ target, set })` for an upsert, `db.$count(table, where)` for a count, `.returning()` for the written row. `sql` only for what the builder cannot express, and never `sql.raw` with input.
- **`update` and `delete` always have `.where`.**
- **Pages:** by cursor (`lists.md`), never `.offset`.

## No regex for a known format

Zod has the format: `z.email()`, `z.uuid()`, `z.url()`, `z.e164()`, `z.iso.date()`, `z.iso.datetime()`. A string method does the simple test: `startsWith`, `endsWith`, `includes`, `replaceAll`. A regex is only for a format that neither covers. This applies to app code too.
