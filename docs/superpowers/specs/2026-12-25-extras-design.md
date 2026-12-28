# Extras and preview note: Design

Date: 25/12/2026 · Status: approved by the user (25/12/2026), extras row layout A picked from mockups. **Changed 28/12/2026 (the user: players miss it):** the row shows by default on your own plans, also ones saved before; Remove is remembered in the browser; shared plans open as sent; the counter says /24 until someone is in the extras

## Intent
Players may be able to bring more than 24 characters (a leak says 24–32; the official Developer Radio says "24 Characters" required). Give them optional room for 8 more, without publishing leaked data on the site.

## Goals
**Extras**
- "Add extras" button under the 6 teams adds one row of 8, marked "Optional, not confirmed". Off by default: nothing changes until it is pressed. Works for the period plan and the Custom bans plan, each on its own.
- With the row on, the roster maximum is 32 (`24/32`); without it, 24. New characters fill the teams first, then the extras.
- Layout A, "one slim row": full width under the teams, about 70px tall, dashed border, gold "Extras" title with "Optional, not confirmed" under it, 8 spots on one line, count and Remove on the right. Phones (and the narrow side-by-side column): title line, then 2 rows of 4. Option B (a wide box with its title on top) was not picked.
- Removing the row asks first when it holds anyone, then takes those characters out of the roster and off any stage.
- Stages: extras sit below Team 6 in the pool. Drag one onto a place in a stage, or tap it and then tap the place (phones are 67% of visits).
- A swap changes **that stage only**. It shows as "edited", Reset undoes it, and the replaced character gets that use back.
- The stage needs a team first. Nobody can be on one stage twice. Bans and the 2-use limit apply as for everyone.
- Extras are not a team: no name, no note, and they can't be placed on a stage as a group.
- Saved, included in share links, and shown as a small row on Overview (and so in the copied image).

**Preview note**
- ⓘ next to the PREVIEW label: "Preview: enemies and rules may change before 5.0." Only while the period's status is `preview`. In the tooltip, not inline (layout rules in CLAUDE.md).

## Non-goals
- Leaked enemies, buffs, stage formats or effects. Custom enemies. A separate leaked site.
- Enhance marks and a boss stage helper (offered, not chosen).
- A "same team can't repeat on the last 3 stages" rule: no source says so, and the leaked guide says both uses can go to two Finals. The 2-use warning already covers it.

## Approaches
1. **Extras as two more team boxes (chosen).** Roster, saving, share links and stage swaps already work from the team boxes. Needs care wherever a box is treated as a placeable team.
2. A separate `extras` list. Cleaner name, but roster, saving, links and swaps would all have to learn about it.
3. Roster of 32 with 8 normal teams. Almost no code, but not what the user asked for.

## Constraints
- Old saved plans and links must open exactly as before. An old plan that already has more than 6 boxes shows the additional ones as extras: nobody is dropped.
- Never a scrolling box inside a scrolling page. The stacked Roster view must still fit the window.

## Left to the builder
Names in code, the wording of messages, and how the extra boxes are marked in the period data.
