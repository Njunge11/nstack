# Web skills cleanup: word counts

The cleanup of the web skills ran from 11 to 13 December 2026.

- **Before:** commit `688d75e` (8 December 2026, release 2.9.4).
- **Now:** commit `3b87131` (13 December 2026).
- **The count:** the words of all the `.md` files of a skill, without `assets/` and `evals/`.

## Cleaned skills

| Skill | Before | Now | Change |
| --- | ---: | ---: | ---: |
| `implement-frontend` | 7,313 | 730 | −90% |
| `implement-steps` | 1,879 | 345 | −82% |
| `implement-backend` | 5,600 | 1,100 | −80% |
| The 2 reviewer agents | 778 | 154 | −80% |
| `trpc-backend-tests` | 2,975 | 998 | −66% |
| `trpc-backend-standards` | 5,458 | 1,904 | −65% |
| `review-frontend-feature` | 1,915 | 663 | −65% |
| `backend-entry-points` | 2,069 | 923 | −55% |
| `review-backend-feature` | 916 | 471 | −49% |
| `frontend-standards` | 3,609 | 2,137 | −41% |
| `implementation-planner` | 3,225 | 1,898 | −41% |
| The recipes (11 → 10) | 9,743 | 6,350 | −35% |
| **Total** | **45,480** | **17,673** | **−61%** |

## Skills not cleaned yet

| Skill | Before | Now |
| --- | ---: | ---: |
| `e2e-tests` | 7,933 | 7,592 |
| `state-machines` | 5,300 | 5,294 |
| `web-scaffold-repo` | 3,281 | 3,370 |
| `flow-diagram` | 3,273 | 3,265 |
| `eve-agent` | 2,673 | 2,537 |
| `open-feature-pr` | 1,729 | 1,467 |
| `web-structure` | 1,265 | 1,290 |
| `frontend-wiring` | 838 | 750 |
| `frontend-authoring-custom` | 723 | 624 |

All web skills together: 72,500 → 43,900 words (−39%).

## What the cleanup did

- A rule that lint checks left its skill. The lint message states the rule.
- A rule that more than one skill held keeps one home.
- A rule of general practice, with no choice of the team in it, left.
- Each rule that stayed agrees with the official docs of its tool.
- The rules that stayed are comments in annotated code examples.
