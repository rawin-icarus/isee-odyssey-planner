# Desktop layout: Overview on one screen, team names on Stages

Chosen by the user on 23/12/2026 from before/after pictures of the real pages.

## Decided
- **The look stays as it is.** Three restyles of the portraits and team cards were shown (tidy badges, a plate under the face, joined game-style strips). The user kept today's look. Don't re-propose.
- **Desktop first.** Phones keep their current layout.
- **Overview, "One screen" (default, marked NEW) or "List" (the layout from before).** One screen shows the first half of the route on the left and the second half on the right. The switch sits at the right end of the button row. The NEW mark goes away once either button is clicked, and the choice is remembered (`iop.overviewLayout.v1`).
- **Copied and saved images stay one column** in both layouts, so shared pictures look the same as before.
- **Stages:** the pool on the left shows each team's name, to match the name on a stage. A plain "Normal wave" no longer has a "Normal" tag next to it (also on phones).

## Limits
- Under 1,240px wide, two columns don't fit: the Overview is the list and the switch is hidden.
- Window under 820px high: the team name moves under the grip, so the pool gets no scrollbar of its own. Under 670px it is hidden.

## Shown but not picked
- Roster: search and filters in one row (all characters visible at 1440×900), and a gap under the 24/24 bar.

## Approaches
Two columns are CSS on the same list, not a second component: the reading order, the tests and the image export stay shared.
