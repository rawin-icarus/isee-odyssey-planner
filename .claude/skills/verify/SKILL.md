---
name: verify
description: Check a planner change before calling it done or pushing. Use after any edit to the site, its data or the worker.
---
Pick the smallest level that covers the change. Run each check once.

| Change | Check |
|---|---|
| Docs only | Nothing |
| Data, text, rules or worker | `npm test` |
| Anything players see | `npm run lint`, `npm test`, then look at it (below) |
| Several pages, drag and drop, sharing, import, saving, or phone layout | All of the above, `npm run build` instead of `npm test`, plus `npm run test:safari` |

## Look at it
1. Open the site: the `planner` preview in the desktop app, or `npm run dev` with Playwright's Chromium in the cloud.
2. At PC size (1440x900) and phone size (390x844), do what the change affects, as a player would.
3. If the change affects how a character, team or enemy looks or behaves, check every place it appears: Roster, Stages, Overview, copied image, shared link, My characters.
4. Check the console for errors, and the layout rules in CLAUDE.md.
5. Show a screenshot of each size.

Never send feedback or create share links on the live site. Say what was checked, what failed and what was skipped.
