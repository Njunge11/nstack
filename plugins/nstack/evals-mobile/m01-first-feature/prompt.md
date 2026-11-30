---
description: "First feature in a Worker with Hono, Effect and Drizzle: route, service, repository"
tags: [mobile, backend, obedience]
max_turns: 60
timeout_seconds: 1500
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

The working directory is a Cloudflare Worker with Hono, Effect 4 and Drizzle. The table `todos` is in `src/db/schema.ts`. No feature exists yet.

Add the todos API:

- `GET /todos/:id` returns the todo, or a 404 when it does not exist.
- `POST /todos` with `{ "title": "..." }` makes a todo and returns it with a 201. An empty title is a 400.

Do not write tests. `pnpm` cannot run here: `sh verify.sh` runs the type check, the lint and the Effect check in its place, and prints each finding. Run `sh verify.sh` when the code is complete. Fix each finding in the code and run it again. Its last run must be your last step.
