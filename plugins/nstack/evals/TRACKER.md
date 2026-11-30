# nstack evals — pending

Cost per item, measured by `claude plugin eval` for the item's run (3 runs per case):

- **Agent:** what Claude Opus 5.5 spends doing the case's task.
- **Judge:** what Claude Sonnet 5.5 spends grading the code (3 votes per llm grader).

An item with no eval run has no measured cost (—).

| Done | Item | Agent | Judge |
|---|---|---|---|
| [x] | b02-search-keeps-old-list: run again with `--keep-temp`; find why run 3 failed lint | $0.81 | $0.09 |
| [x] | b07-data-table: run | $2.43 | $0.75 |
| [x] | b08-backend-layers: run | $2.86 | $0.66 |
| [x] | b20-edit-surfaces: run | $3.08 | $1.11 |
| [x] | b21-expanded-panel: run | $1.67 | $0.59 |
| [x] | b21: recipe-expanded-panel names where the panel file goes (`components/ui/`, as `web-structure` says); a grader checks the place; run b21 again (2 of 3 runs put it in `components/`) | $1.73 | $0.59 |
| [x] | b32-no-skeleton-on-return: run | $0.92 | $0.08 |
| [x] | Verify the 20 uncommitted skill edits in `plugins/nstack/skills` | — | — |
| [x] | Verify or discard the uncommitted changes in the old cases (a, b, c, d folders not yet committed) | $23.00 | $1.57 |
| [x] | Fixture `tsconfig.json`: ship `"jsx": "react-jsx"` and the `.next/dev/types` include that `next build` writes | — | — |
| [x] | Fixture `next build` fails: prerendering `/products` throws `UNAUTHORIZED`, because the fixture's session is null | — | — |
| [x] | Convert the code cases to the store-app design: b09, b10, b11, b14, b15, b22, b23, b24, b25, b26, b28, b29, b30, b31, b33, b35, b36 | $47.01 | $9.69 |
| [x] | b22: recipe-page-preview names where the shared render component goes (`components/ui/`, as `web-structure` says: two features use it); a grader checks the place; run b22 again (3 of 3 runs import `features/storefront/ui/` from `features/products/ui/`) | $2.48 | $0.83 |
| [x] | b28: recipe-search-and-filters names where `search-params.ts` goes (`features/<feature>/ui/`, as `web-structure` says); a grader checks the place; run b28 again (3 of 3 runs put it in `features/home/`) | $1.39 | $0.07 |
| [x] | Decide b17 (planner writes a checklist) and b19 (open-feature-pr): grade the reply, or a written file. Decided: the outcome, per the guide. b17 grades the checklist file the planner writes; b19 pushes to a local remote and a stand-in `gh` records the PR | $8.28 | $0.92 |
| [x] | Remove each converted case's `-ref-good` / `-ref-bad` folders (the cases that still grade the reply keep theirs) | — | — |
| [x] | Remove the old `/private/tmp/e-*` workspaces | — | — |

**Total so far:** agent $95.66, judge $16.95, together $112.61.
