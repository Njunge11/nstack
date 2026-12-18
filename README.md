# nstack

## What nstack is

nstack is a Claude Code plugin that turns a spec into tested, reviewed pull requests. You write the spec. nstack splits it into checklists, builds each checklist test-first, reviews the diff against fixed standards, and opens the PR. The name comes from the factory tool: a nstack guides the work so two builders produce the same part.

## Two parts

The skills are in three folders of the plugin. Each skill loads with `/nstack:<skill>`, from each folder.

- `web/`: the skills for the Next.js + tRPC + Drizzle stack, and the three general skills of the pipeline: `implementation-planner`, `implement-steps` and `open-feature-pr`. A general skill names no stack. `CLAUDE.md` in the root of a repo has one line, `Build skills: <backend build skill>, <frontend build skill>`, and a general skill gets each stack fact from those two skills. A web repo has `Build skills: implement-backend, implement-frontend.`
- `mobile/`: the six skills for an Expo app with a Hono, Effect and Drizzle backend on Cloudflare Workers. A mobile repo has `Build skills: mobile-backend, mobile-ui.`
- `skills/`: the tools that build nstack itself (`skill-audit`, `eval-standards`).

## nstack is opinionated

nstack ships one code structure and one set of rules. The `web-structure` skill owns where every file lives, and the standards skills own how each layer is written. The rules win over the code in the repo — existing code is never a precedent.

- **New project:** works from the first PR. Every file lands in nstack's structure.
- **Existing project:** nstack works, but it moves your code toward its structure — it does not adapt to yours. A surface that violates the rules gets reworked through a step checklist.

Every skill loads on its own with `/nstack:<skill>`. This table shows which ones carry the structure opinion. A **No** row is safe in isolation — it never moves your files. A **Partly** row applies its rules without touching your structure, but its setup reference names nstack's paths.

| Skill | Imposes nstack's structure? |
| --- | --- |
| `web-scaffold-repo` | Yes — it creates the repo in it: the workspace, the hooks, the CI check, `CLAUDE.md`, the lint gates, the test harnesses, and it proves the database and pushes main. Its `assets/` are the source of every repo convention. |
| `mobile-app-scaffold` | Yes — it creates a new Expo app with its API on Cloudflare Workers: the theme and icons of your design system, a hello feature through every layer, the lint gates, the hooks and CI. It asks which phones you have, makes the GitHub repo, the database, the Sentry and Expo projects and the Worker, and installs the app on your phone. It deletes the app and its services when you ask. |
| `mobile-app-builder` | Yes — it builds an app that `mobile-app-scaffold` made, slice by slice from its designs: a checklist per feature, a goal that keeps it working until each box is done, and a separate reviewer. One page for each block (components, data, lists, forms, writes, navigation, animation, backend, AI chat, sign-in, notifications). |
| `web-structure` | Yes — it is the structure. |
| `trpc-backend-standards` | Yes — places every file by the structure tree. |
| `frontend-standards` | Yes — places every file by the structure tree. |
| `implement-backend` | Yes — the lane loads the web-structure skill with the Skill tool in its first step. |
| `implement-frontend` | Yes — the lane loads the web-structure skill with the Skill tool in its first step. |
| `implement-steps` | Yes — the lane loads the web-structure skill with the Skill tool in its first step. |
| `review-backend-feature` | Yes — the review walks the structure tree over the diff. |
| `review-frontend-feature` | Yes — the review walks the structure tree over the diff. |
| `implementation-planner` | Yes — it writes `docs/<project>/`, and its checklists run the lanes above. |
| `trpc-backend-tests` | Partly — the test-quality rules are structure-free; the harness setup expects tests in `features/**/{api,db}/__tests__/`. |
| `e2e-tests` | Partly — the test-quality rules and the design check are structure-free; the setup expects the suite in `packages/e2e/` and the design source files in `docs/designs/`. |
| `mobile-backend` | Yes — it names the files of a feature in a Cloudflare Worker with Hono, Effect and Drizzle: the router, the service and the repository. |
| `mobile-ui` | Yes — it builds a screen from its design with the standard parts of an Expo app, in the feature tree. |
| `mobile-agent` | Yes — it names the files of the chat agent of a feature: the tools, the prompt and the chat cards. |
| `mobile-tests` | Yes — the backend tests of a route and the Maestro flows of a feature, in the feature tree. |
| `mobile-ci` | Yes — it copies the workflows, the turbo config, the CI scripts and the git hooks into the repo. |
| `mobile-review` | No — a read-only reviewer agent checks the diff of a feature against the review checklist of each mobile skill, and each built screen against its design. |
| `open-feature-pr` | No — branch, title, and body conventions only. |
| `state-machines` | No — XState rules for the machine module, the server that moves it, and the React client that renders it. |
| `skill-audit` | No — it audits skills, not your code. |
| `eval-standards` | No — the rules for the evals of a skill: the prompt, the graders, the run and the report. |
| `flow-diagram` | No — it writes `docs/flows/<slug>.json` and builds the click-through page beside it. The folder is the skill's own convention. |
| `frontend-wiring`, `frontend-authoring-custom` | No — the one-time tRPC wiring and the custom-component rules. The frontend lanes and the frontend review load each one when the work touches it, so they are not in the `/` menu. |
| `recipe-*` (11 skills) | No — each holds the build order and the Verify list of one frontend surface. The frontend lanes and the frontend review load each one whose catalog row matches the work, so they are not in the `/` menu. |

## Human in the loop — on purpose

nstack does the heavy lifting. It plans the checklists, writes the tests and the code, runs the suites, opens the PRs, and reviews every diff item by item against the standards. You do not write the code, and you do not walk the review checklists.

Your job is judgment at the checkpoints: answer the spec's open decisions, start each checklist, read each review verdict, and merge. nstack also checks the running app: the end-to-end tests walk each flow in a real browser, and the design check compares each built screen with its design source file. A `Manual verification` item is left only for a check that no script can run, such as a real turn sent to a model.

With more refinement and iteration, nstack can automate more of the pipeline. The direction: you hand nstack a spec, and it works through the checklists autonomously, manages its own handoffs and worktrees, and returns reviewed PRs for you to merge.

## Tech stack

nstack's standards and recipes target one stack:

- Next.js (App Router)
- tRPC
- Drizzle ORM + PostgreSQL
- TanStack Query v5
- shadcn/ui + Tailwind CSS
- Vitest + PGlite for backend tests
- Playwright for end-to-end tests on the built app, and for the check of each built screen against its design source file. There is no component-test layer.

## How to install

Run these three commands in Claude Code:

```text
/plugin marketplace add Njunge11/nstack
/plugin install nstack@mita-labs-plugins-official
/reload-plugins
```

To try it without installing, start Claude Code from this repo with `claude --plugin-dir ./plugins/nstack`.

## How to use

The workflow, end to end:

```mermaid
flowchart TD
    S[Spec doc] --> P[implementation-planner]
    P --> T["tracker.md + checklists — one checklist = one PR"]
    T -->|"backend TDD /goal"| B[implement-backend]
    T -->|"frontend TDD /goal"| F[implement-frontend]
    T -->|"step /goal"| SL[implement-steps]
    B --> R["read-only review in a subagent — review-backend-feature or review-frontend-feature"]
    F --> R
    SL --> R
    R --> X[the /goal session fixes every fail line in one commit]
    X --> O[open-feature-pr pushes once and opens the PR]
    O --> M[you read the review verdict and merge]
```

Example: your spec is `docs/growth/spec.md`.

0. **Scaffold** (a new repo only). Run `/nstack:web-scaffold-repo <name> --apps web`. It writes the workspace, the hooks, the CI workflow and `CLAUDE.md`, proves the database answers, and pushes main with a green first run.
1. **Plan.** Run `/nstack:implementation-planner docs/growth/spec.md`. The planner audits the repo, asks you about the spec's open decisions, then writes `docs/growth/tracker.md` and one checklist per PR. Each tracker row carries a `/goal` run command.
2. **Build.** Copy one checklist's `/goal` command from the tracker and run it. The command starts the right lane — `implement-backend`, `implement-frontend`, or `implement-steps` — and keeps it working until every Done item is proven in the transcript. The lane runs in the `/goal` session itself: it loads its standards, builds test-first, and runs an independent, read-only review in a subagent that reports a per-item verdict. The session fixes every `fail` line, then pushes the branch once and opens the PR. A slice with a Backend and a Frontend section builds both in the same session and opens one PR.
3. **Merge.** Read the PR and the review verdict, then merge.

In an Expo project the same commands apply, with these differences: the scaffold is `/nstack:mobile-app-scaffold`, the commands of the tracker name `mobile-backend` and `mobile-ui`, the review is `mobile-review`, and each checklist ends with a push to `main` in the place of a PR. The build of a mobile checklist runs the backend tests only: no flow, no emulator and no build of the app. The developer checks each screen on a phone, with the steps of `## Manual verification`.

You can also invoke any skill directly with `/nstack:<skill>` — for example `/nstack:frontend-standards` loads the frontend rules while you work by hand. Skills also load automatically when your task matches their descriptions.

## License

MIT
