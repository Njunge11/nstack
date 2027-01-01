---
name: mobile-design-audit
description: Measures and corrects the polish of the designs and of the code of an app that the mobile-app-scaffold skill made - alignment, spacing, text placement, type, color, contrast, and one look for the same thing on each screen. Use when the user asks to review, audit, check, polish or fix the designs, the boards, the UI or the look of a screen, says that something looks off, misaligned, inconsistent or unpolished, or before a release, even when they do not say "audit".
---

# Mobile design audit

The eye misses 1 px. The scripts measure, and give each fault its one correction: the same fault always gets the same correction.

The design system is the rule. A board and the code change to it, never the design system to them.

## Run

From the root of the repo. The first command needs Chrome, and takes 15 seconds for 200 boards.

```
node ${CLAUDE_SKILL_DIR}/scripts/audit-boards.mjs designs design-system/tokens.json
cd app && bun run lint
```

The first line of the first command is `PASS` or `FAIL`. Each fault line has the value that is there, and after `Use` the value that corrects it. The second command is the linter of the app: its rule `nstack/theme-values` reports each raw value, and each space and radius that is not one step of its own scale.

| Check | A fault | Source |
|---|---|---|
| spacing | A padding, a margin, a gap, or the room between two stacked blocks that is not a step of the spacing scale | `tokens.json` |
| radius | A corner that is not a step of the radius scale, and not a full round | `tokens.json` |
| type | A text that is not one style of the type scale. A style under 11 px | `tokens.json`; Apple, Typography |
| color | A text, fill, border or shadow that is not a token of the theme | `tokens.json` |
| contrast | A text under 4.5 to 1 on what is behind it; under 3 to 1 from 24 px, or from 18.66 px bold | WCAG 2.2, 1.4.3 |
| text placement | A text that is cut, or that leaves its box or the screen | |
| alignment | A label off the center of its button. An edge 1 to 3 px from the edge that the same thing has on the other boards | |
| consistency | A control or a box that differs from its look on the other boards in one value, by 4 px or less | |

`not measured` lists each part in a font that is not of the design system, as a keyboard or a permission dialog of the phone. A screen of the app in that list has the wrong font.

A figure in a sentence has the font of figures and the size of the sentence: no fault. A line is measured at its line height, as the app draws it: a browser draws a line with a figure 1 px higher.

## Correct

1. Add `--fix` to each command. The first writes the correction of each spacing, radius, type and color fault into the boards, and lists each kind of correction under `corrected`. The linter writes the nearest step in place of each space and radius that is not one step: the same rule.
2. Make each fault that stays, by hand:

| The fault | The correction |
|---|---|
| contrast, on a control that the user cannot use on that screen | `aria-disabled="true"` on the control: such a control has no least contrast |
| contrast, on other text | The token that the line names |
| alignment, consistency | The value that the line names |
| A shadow | The shadow token whose `usage` in `tokens.json` names the component |
| text placement | Show the user the board: the text or its box must change |

3. Run both commands until the first gives `PASS` and the linter reports nothing.
4. Publish each changed board to the designs artifact of `design-sources.json`, at `project/<Board>.dc.html`.
5. A clean board with an old screen helps no user. The code has the old value of a board in two more forms that the linter does not see: a space or a radius through a constant, and a `fontSize`, `lineHeight` or `fontWeight` apart from its type style. Find each, and give it the token that its board now has.
6. Start the `nstack:mobile-builder-reviewer` agent with the lines of `corrected` that are a room between two blocks: it compares those places of each screen with the board. Correct each difference that it reports.

## Report

The first line of the board audit before and after, the count of changed boards and of changed screens, and each fault that waits for the user.
