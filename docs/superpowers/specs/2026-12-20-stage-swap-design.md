# Swap a character on one stage: design (2026-12-20)

Status: built on branch `stage-swap`, not live; the user is trying it first · Changes one non-goal of `2026-12-17-stages-point-to-teams-design.md` ("No per-stage editing")

## Why
Feedback from a player with a limited roster: they need the same DPS with stronger supports on one stage and weaker ones on another. Stages only show whole teams, so that run can't be planned here. The user's reading: trade a character between Team 1 and Team 2 on one stage, while other stages keep the same team presets.

## Goals
- Two stages can trade one character. The teams on the Roster tab and all other stages don't change.
- A swapped stage is obvious and easy to undo.
- Players who use locked teams see no change.

## Non-goals
- Dragging single characters out of the team list (user's call: dragging there already places the whole team).
- A character in two team boxes, or more than 6 teams.

## Anti-goals
- Bringing back stale stages: only the swapped character may differ from the team.
- Breaking old saved plans or share links.

## Behaviour
- Drag a character on a stage card onto a character on another stage: they trade places on those two stages. Onto an empty slot of another stage that has a team: they move there. Uses stay balanced either way.
- Blocked with a toast: a trade that would put the same character twice in one stage. A stage with no team is not a target.
- Look (user picked B, `design/stage-swap-options.html`): dashed gold outline on the swapped character, with "edited" and a Reset button under the team name (beside it, long names squashed the stage name).
- Only visitors from another team count as swapped, wherever they stand. A character who comes back to a stage of their own team takes their usual place again, and the visitor who stood there covers the teammate who left (user's report, 2026-12-20).
- Reset returns that stage to its team. The other stage keeps its half; if that puts someone over 2 uses, the existing warning shows. Dragging the pair back undoes both.
- Everyone else on an edited stage still follows the team. A swap disappears when either character leaves the roster, or the replaced character leaves that team.
- Swaps travel with the team when it is dragged to another stage. Placing a team from the list or clearing the stage drops them.
- Tapping a stage still opens the team picker. On phones, hold then drag, as with teams.
- Overview and the copied image show the swapped lineup, with "edited" beside the team name.

## Approaches
- **A (picked):** store swaps as small exceptions on top of the stage's team.
- **B:** extra teams, with characters allowed in several. Stages always equal a team, but the Roster tab grows for everyone and the one-team-per-character code must be rebuilt.
- **C:** leave it. No work, but these runs can't be planned.

## Builder notes
- Plan gains optional `stageSwaps: Record<stageId, { out: string | null; in: string | null; spot?: number }[]>`. Key by the replaced character (`out`), not the slot, so reordering a team can't swap the wrong person; `spot` is only for empty slots. `deriveSlots` applies them after the team. `slots` is still never edited directly.
- One clean-up function drops invalid swaps after every action and on load. Trailblazer path and friend changes rename the id inside swaps.
- Share link: optional `sw` field, only when there are swaps. Links without it open as before.
- Tests first: trade, move to empty, duplicate blocked, trade back clears both, reset, reorder, roster removal, team moved/replaced, share round trip, old links, and that dragging in the team list still places the whole team.
- Update the Stages hint text, which says a stage always shows its team, and the What's new card.
