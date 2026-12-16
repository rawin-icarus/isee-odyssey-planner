# Team-first planning flow: Design

Date: 2026-12-16 · Status: approved · Builds on `2026-12-16-isee-odyssey-planner-design.md`

## 1. Intent and why

Most players think in **teams**, not single characters ("my Firefly team", "my Acheron team"). Today the planner makes them pick 24 characters one by one on the Roster tab, then fill 48 stage slots one character at a time. This change makes the planner work the way players think: **build your teams on the Roster tab, then drop whole teams onto stages.**

The numbers fit: a D4 run is 12 stages × 4 slots = 48 = 24 characters × 2 uses. So **6 teams of 4, each played on 2 stages, fill a run exactly.**

Success: a player builds 6 teams and fills all 12 stages with about 12 drops, then fine-tunes a few stages by swapping single characters.

## 2. Goals, non-goals, anti-goals

**Goals**
- The Roster tab becomes a team builder: **exactly 6 team boxes of 4**. Your roster is everyone in them.
- On the Stages tab, the pool shows your 6 teams. Drag a team (or tap it, then tap a stage) to fill a stage.
- Single-character edits on stages keep working exactly as today.
- Teams are saved in the browser with the plan and come back from a shared plan link.

**Non-goals**
- A separate shareable "saved team" link (the user explicitly doesn't want one).
- Team names, more or fewer than 6 teams, team suggestions or tier ratings.
- A character in two teams. A shared support is handled on the stage, by swapping it in after a team is dropped. Uses stay counted per character.
- Changes to the Overview tab or the PNG export.

**Anti-goals (a failure even if it "works")**
- Losing anyone's existing saved plan, or breaking existing share links.
- Silently placing a character who has no uses left, or silently dropping one from a team.
- Phone users being unable to build teams or place them (everything must work by tapping).

## 3. Constraints

- All existing rules hold, unchanged: 24 roster cap (from the data's `roster`), bans and Fairwind exemptions, trials always eligible, one friend pick, max 2 uses per character, no duplicate in one stage, unchosen fork route doesn't count.
- The share link keeps its current shape (`#plan=…`, lz-string, same fields). Old links must still open.
- Style stays minimal + gold accents. Motion follows Emil Kowalski's `apple-design` skill (motion only) and respects reduced motion.
- Another branch (feedback form) touches `App.tsx`, `Footer.tsx` and `app.css`. Expect small merge conflicts there. Don't push to `main` without the user's OK, because it auto-deploys.

## 4. Approaches

- **A. Teams are part of the saved plan (chosen).** The plan stores 6 boxes of 4. The roster is derived from them. The share link keeps its format, with the roster list written in team order so teams can be rebuilt from it. One source of truth.
- **B. Teams as a grouping on top of today's flat roster.** Fewer files change, but roster and teams must be kept in sync (a source of bugs), and shared links would lose the grouping.
- **C. Put teams in the share link as a new field.** Ruled out: the user wants the link unchanged and no team-link feature.

The user picked **A** on the recommendation.

## 5. What the user sees

### Roster tab (team builder)

```
 18/24   Tap a team, then tap characters to fill it.   [Clear roster] [Next: Stages →]
 ┌ Team 1 ───────────┐ ┌ Team 2 ───────────┐ ┌ Team 3 ───────────┐
 │ [A] [B] [C] [D]   │ │ [E] [F] [ ] [ ]   │ │ [ ] [ ] [ ] [ ]   │   ← selected box has a gold outline
 └───────────────────┘ └───────────────────┘ └───────────────────┘
 ┌ Team 4 ┐ ┌ Team 5 ┐ ┌ Team 6 ┐   (3 × 2 on PC, 2 columns on phone)
 Trial characters  [T][T][T][T]      Friend  [F] E? [Change] [Remove]
 Your characters   filters…  [grid of owned characters, ✓ + team number on picked ones]
```

- **Selecting a box:** tap a team box to select it (gold outline). Tapping a character in the trials row or the "Your characters" grid adds them to the next empty spot in the selected box. When the box fills, the selection moves to the next box with room. With no box selected, a tap adds to the first box with room, so it still feels like today's click-to-add.
- **Dragging also works:** drag from the grid into a team spot. Drag between spots, or between boxes, to move (onto an empty spot) or swap (onto a filled one). Drag from a team back to the grid to remove.
- **Removing:** tapping a character in a team box, or tapping an already picked character in the grid, takes them out of the team. That means out of the roster, and out of every stage, as today.
- **Grid markers:** picked characters show the existing ✓ plus a small team number. Banned characters stay greyed with the reason, as today.
- **Friend:** the friend picker works as today. The chosen friend takes a spot in the selected box (or the first box with room) and shows the F badge. Changing the friend replaces them in the same spot. The friend Eidolon picker stays in the Friend section.
- **Full:** when all 24 spots are filled, further taps show the existing "Roster full (24/24)" toast. The counter and the "Next" button behave as today.
- **Clear roster** empties all 6 boxes (with the existing confirm).
- The "In your roster but not owned" strays section stays. Those characters sit in their team boxes with the existing "not owned" marker, and the section still lists them for removal.

### Stages tab

- **Pool = 6 team rows.** Each row has a grip handle and the team's portraits. Each portrait still shows uses left, the T/F badges and warnings. Empty team spots show as faint placeholders. Filters/search stay and dim the portraits that don't match. On phones the pool is still the pull-up drawer.
- **Place a team:** drag the row's grip onto a stage card. Or tap the grip (the row highlights gold), then tap a stage card. This **replaces** that stage's current team, as today's stage-to-stage copy does.
- **Someone has no uses left:** the others are placed, the used-up character's slot stays empty with an outline that pulses once, and a toast names who was skipped ("Robin: no uses left").
- **Single characters work as today:** drag a portrait out of a team row into a slot, tap a portrait then tap a slot, drag between slots to move or swap, drag back to the pool to remove. **Clicking a placed character removes it.** Swapping by tapping is done as remove + re-add (user's call: click = remove, drag = swap/move).
- The existing stage-to-stage team grip (copy, or move when no uses are left), "select a stage, then tap characters", the route map, notes and status strip are unchanged.

### Motion (apple-design, motion only)

- A dropped team fills its 4 slots with a short stagger (about 30–40 ms apart, ~180 ms each, the existing ease `cubic-bezier(.2,.8,.2,1)`).
- A team-row drag shows the existing team overlay (a row of portraits).
- With reduced motion: no stagger and no pulse, instant fills.

## 6. Data and saving (decided parts)

- The plan gains `teams: (string | null)[][]`, 6 arrays of 4. The number of teams = the data's `roster` ÷ the stage slot size (24 ÷ 4 = 6 for D4), so a data change doesn't need code.
- The **roster is derived from the teams**: every non-empty spot, with the friend excluded from `roster` (the friend still lives in `plan.friend`, and its spot in a team marks where it sits). `rosterMembers` and all rule functions keep their meaning, so the rules engine barely changes.
- **Old saved plans** (no `teams`) load with their roster filled into the boxes in order, 4 per box, then the friend in the next free spot. Nothing is lost.
- **Share link:** same `#plan=` shape and same fields. The roster list `r` is written **in team order with empty strings for empty spots**, and the friend's id sits at its spot (it is still in `f` too). Decoding rebuilds the teams from that order. An old link (no padding, no friend in `r`) opens by filling boxes in order, like an old saved plan. Builder's call, flagged for the user: the content of `r` changes slightly, but old and new links both open.
- Team boxes hold 24 spots in total. If a period's data ever sets `trialsCountTowardRoster: false`, the counter follows the existing `rosterCount`, so 24 spots may show fewer than 24 counted. That's acceptable for now.

## 7. Small calls made while writing (check while reading)

- Moving a character between team boxes doesn't touch the stages. Only removing them from the roster clears their stage slots.
- A team with fewer than 4 people can still be dropped. It fills slots in box order, and its empty spots leave stage slots empty.
- A team's spot order = the stage slot order when dropped.
- While a team row is selected on the Stages tab, tapping a stage card places the team (instead of selecting the stage). Escape or tapping the row again clears it.
- Dropping a team on a stage that already has a team replaces it without a confirm, as today's stage-to-stage copy does.
- If the friend is removed or changed, their team spot empties or takes the new friend.

## 8. Left to the builder

- Exact action names and reducer shape (for example `addToTeam`, `removeFromTeam`, `moveTeamSpot`, `placeTeamOnStage`), and keeping `roster` in sync with `teams`.
- A partial-place rule function, next to `placeTeam` in `src/rules/stages.ts`: places who it can, returns who was skipped and why.
- dnd ids and data shapes for team rows and team spots (extend `src/ui/stages/dnd.ts`). The Roster tab needs its own `DndContext`.
- Component split (for example `TeamBox`, `TeamRow`), CSS, and the test layout. Tests first for: team actions and roster derivation, roster cap, friend handling, old-plan migration, share-link round trip (including old links), partial team placement, and UI tests for tap and drag on both tabs.
- Updating the Roster/Stages help text and the main design doc (§5) once built.
