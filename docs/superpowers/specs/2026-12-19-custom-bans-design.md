# Custom bans: design (2026-12-19)

## Why
Two feedback messages (18/12 and 19/12/2026) ask to change the element and path bans, to see how an account holds up under possible future rotations.

## Goals
- Try another element and path ban on your own teams: at most one of each, like the real periods (the user's call, 19/12/2026).
- Never touch the real period plan.
- Share a custom-ban plan without it being mistaken for the real rotation.

Not included: custom stages, enemies, trials, Fortune or Fairwind; several saved ban sets; light cones (separate request).

## What players see
- **Period dropdown:** each period, plus one "Custom bans" entry. The site still opens on the real period, never on Custom bans (a shared custom link is the exception).
- **Header in Custom bans:** a gold CUSTOM badge, and the banned element and path ("none" when there are none), which are themselves the button that opens the pop-up (no separate Edit button; the user's call, 19/12/2026). The period dropdown stays in the same place whatever is banned. The real period's header does not change.
- **Edit pop-up (option A in `design/custom-bans-options.html`):** every element and path with icon and name; tap to ban or unban, applied at once. It opens by itself when Custom bans is chosen in the dropdown (not from a shared link). One element and one path: tapping another swaps it. Closes with Done, Esc or a click outside. A path is listed once a released character has it, the same rule as the filters.
- **Reminder in the pop-up, small text:** "Trial and Fairwind characters ignore bans. You can still add banned characters, in case they become one; they stay marked with “!”."
- **Reset to Period 1 bans:** puts back the period's bans and keeps the teams.
- **Copy from Period 1:** replaces the custom plan's teams, stages and notes with the current real plan and keeps the custom bans. Asks first, because it overwrites.
- **First open:** a copy of the period's plan and bans.
- **Characters you ban stay in their teams** and are flagged by the existing warnings. Nothing is removed. In Custom bans a banned character can also be added (team, friend, Trailblazer path) and stays marked, because it might be a Trial or Fairwind one in that future period (the user's call, 19/12/2026). The real period still blocks them.
- **Overview and its image:** titled "Custom bans" with the CUSTOM badge and the custom ban list.
- **Share links:** carry the custom bans and open in Custom bans. "Save as my plan" saves to the custom plan, never the real one.

## Approaches
1. **Separate mode with its own plan (chosen by the user).** Safe, and you can switch back and forth to compare. Cost: later edits to one plan don't reach the other, which is why "Copy from Period 1" exists.
2. Edit bans on the real plan: simpler, but experimenting would change the real teams.
3. Temporary preview: smallest, but nothing can be kept or shared.

## How it works
- A plan gets an optional `bans: { elements, paths }`. Present = a custom plan. `periodId` stays the real period's id, so stages, trials and Fairwind come from the period file.
- A helper returns the period with the custom bans swapped in. The rules, warnings, bench, filters and Trailblazer menu already read bans from the period, so they need no rule changes.
- Saved under its own browser storage key per period. Existing saved plans are untouched.
- Share data gets one optional field for the bans. Old links open as before, and short links need no server change.
- Unknown elements or paths in saved or shared data are dropped.
- With a second period, Custom bans is based on the period you switched from.

## Testing
Tests first: custom bans applied to the rules, Trial and Fairwind still exempt, first-open copy, real plan unchanged after custom edits, reset, copy, share round trip, old links, bad data. Then a check in the browser at desktop and phone width.
