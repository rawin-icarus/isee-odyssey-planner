# Stages point to teams — design (2026-12-17)

## Why
Each stage stored its own copy of characters, kept in sync with the Roster teams by the `gaps` logic in `plan.ts`. After many adds, removes and moves on page 1 the copies drifted (reported: Stage 1 and Stage 6 showed a stale lineup that no longer matched Team 4). The user decided stages simply follow teams: to change a stage, change the team on page 1.

## Goals
- A stage stores only which team it uses (or none) and always shows that team's current lineup.
- Team names: default "Team N", renamable on page 1 (max 20 chars, blank = default). Shown on stage cards, Overview and the copied image.
- Old share links and saved plans keep opening.

## Non-goals / anti-goals
- No per-stage editing or "detach from team".
- A stage must never show characters that differ from its team.

## Behaviour
- Page 1: click a team's name to rename it.
- Stages page: drop a team from the pool, or drag a stage's team to another stage (swap with a filled stage, move onto an empty one). A filled card shows the team name and a × that clears the stage; dragging the stage's grip to the pool also clears it.
- Removed: single-character drag onto slots, tap-to-remove, "select a stage then tap characters". Pool characters no longer act on stages.
- Uses limit: a stage always shows its full team. Over-use is flagged by the existing `overUse` problem (red warning, counted in the status strip). No skipping, no gaps.
- Old plans/links: each stage is matched with `matchStageTeams` (most shared characters). No overlap or a tie → stage empty.

## Approaches
- **A (picked):** Plan gains `stageTeams: Record<stageId, number | null>` and `teamNames?: string[]`. `plan.slots` stays but is always rebuilt in full from `stageTeams` + `teams` after every reducer action and on load (one `deriveSlots` function), never patched. Rule checks, problems, Overview and most tests keep reading `slots` unchanged.
- **B:** remove `slots`; every consumer reads the team. Cleaner on paper, touches every screen and about half the tests for the same guarantee.

## Builder notes
- Share link v3: `st` (stage → team index, -1 = none) and `tn` (team names, only non-default). `s` is no longer written; v1/v2 links convert via `matchStageTeams`.
- The `gaps` field and the `vacate`/`fillGap` logic are removed; old saved `gaps` are ignored.
- Reducer: `placeTeam` sets `stageTeams[stageId] = team`; `clearStage`, `moveTeam`, `swapTeams`, `clearStages` act on `stageTeams`; `place`/`clear`/`copyTeam` go away; new `renameTeam`.
