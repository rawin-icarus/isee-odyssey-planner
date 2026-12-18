# Team note (short design), 18/12/2026

## Why
Notes exist only per stage. A team can sit on two stages (each character has 2 uses), or on both route branches 7A/7B while you plan either path, so a note about the team itself ("Ult Ruan Mei first", "needs E1") has to be typed on every stage. A team note is written once and follows the team.

## Goals / non-goals
- Goal: one note per team box, shown wherever that team appears. Long notes are never cut.
- Non-goal: changing stage notes (they stay for stage-specific tips).
- Non-goal: showing team notes in the Stages page team pool (left side).
- Anti-goal: taller team boxes on a normal PC screen; a scrolling box inside the page; truncated note text.

## Approaches considered (user picked from mockups)
- Roster: **beside the portraits, wrapping up to 3 lines** (picked) vs always under the portraits (every box taller) vs a ✎ button (hard to find). Long-note handling: **wrap beside** (picked) vs jump under when long vs smaller portraits.
- Overview/PNG: **one joined note column `team note · stage note`** (picked) vs team note under the team name (squeezed) vs a "Team notes" list at the bottom (eye has to jump).
- Stages page: **show the team note read-only above the stage note** (picked) vs not shown.
- Mockups: `design/team-note-options.html`, `design/team-note-long.html`, `design/team-note-stage.html`.

## Design
- **Data:** `Plan.teamNotes?: string[]` indexed by team box, like `teamNames`. Max 60 characters (reuse `NOTE_MAX`). Omitted when all empty. Normalized on load (strings only, capped, sliced to team count). Saved locally and included in share links (short key, like `tn` for names).
- **Action:** `setTeamNote { team, text }`, capped at 60.
- **Roster page (TeamBoxes):** a note field beside the portraits in each team box, placeholder "add a team note…", wraps (textarea-like, auto height, no inner scroll), full text always visible. At the real box width (~380px) 60 characters fit in 3 lines, the portrait height, so the box doesn't grow. Narrower windows may wrap to a 4th line; that's fine.
- **Stages page (StageCard):** when the stage's team has a note, show it read-only in warmer grey above the stage note input, small "Team" label, tooltip "Team note: edit it on the Roster tab".
- **Overview card (also Copy image / Save PNG):** the note column shows `team note · stage note` (either alone if the other is empty). Team note in a warmer grey (`#b9a77f`-ish), separator faint. Full text wraps; rows grow only as needed.
- **Clear roster** keeps team notes (as it keeps team names and stage notes).

## Left to the builder
Exact CSS, field element (textarea with auto-height vs contenteditable), share key name, test coverage shape.
