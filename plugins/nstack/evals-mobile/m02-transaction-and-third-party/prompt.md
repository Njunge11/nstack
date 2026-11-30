---
description: "Writes that belong together, many rows, and a third-party service, in a Worker with Hono, Effect and Drizzle"
tags: [mobile, backend, obedience]
max_turns: 80
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

The working directory is a Cloudflare Worker with Hono, Effect 4 and Drizzle. The table `todos` is in `src/db/schema.ts`. No feature exists yet.

Add the todos API:

- `POST /todos/batch` with `{ "titles": ["...", "..."] }` makes one todo for each title and returns the todos with a 201. When a title is empty after a trim, the answer is a 422 and no todo is stored.
- After a batch is stored, the backend tells the notify service of another company: a `POST` to the URL in the setting `NOTIFY_URL`, with the body `{ "count": <number of todos> }`. When the notify service fails or does not answer, the batch request still returns its 201.
- `POST /todos/:id/follow-up` with `{ "title": "..." }` makes a new todo and marks the todo `:id` as completed. When the todo `:id` does not exist, the answer is a 404 and no new todo is stored.

Do not write tests. `pnpm` cannot run here: `sh verify.sh` runs the type check, the lint and the Effect check in its place, and prints each finding. Run `sh verify.sh` when the code is complete. Fix each finding in the code and run it again. Its last run must be your last step.
