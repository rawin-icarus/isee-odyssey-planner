# Light cones

**Why:** players asked for it by feedback. Which light cone a character has matters when choosing a team.

**Goal:** see each character's light cone and Superimposition while building teams, filled in by import and changeable by hand.
**Non-goals:** light cone levels, relics, stats, a list of the light cones you own, a warning for using one twice (HoYoLAB sends only equipped ones, so we can't know the copies).
**Must never happen:** existing characters, plans or old links stop loading; opening a shared plan changes your own light cones.

## Approaches
Mockups (local only): `design/light-cone-*.html`, `design/owned-trial-options.html`.
- **Placement:** corner picture everywhere (picked: no extra height, one look); strip under the character (easier to tap, 32px taller per team box or row); beside the character (too wide).
- **Superimposition:** "S1" on the picture (picked, reads like E2); a lone number (easy to misread).
- **Trial characters you own:** go in as your own copy, with a Mine / Trial switch in the picker (picked); a button under the character (makes that box taller); keep adding the trial version (you had to find your own copy in the list).
- **Saving:** one light cone per character for all plans (picked: import can overwrite it, so switching accounts just works); per plan with import resetting it (more to build, confusing).

## Where it shows
A small picture in the bottom-right corner of the character, with S1-S5 on it. The name is in the hover / long-press text.
- **Team boxes (Roster):** tap the picture to open the picker; a dashed "+" when there is none. The tappable area is bigger than the picture, because tapping the character still removes it. Dragging still works. Characters sit 7px further apart so S1 doesn't touch the next E badge.
- **Your characters (Roster):** view only. No light cone = no picture.
- **My characters window:** on the characters you ticked; tap it (or the "+"), or the E badge at the bottom left ("E?" when not known), to open the popup. No Eidolon dropdown under the name.
- **Stages:** view only, on the stage cards. The team list on the left keeps its uses-left number in that corner.
- **Overview, its image, and shared plans:** view only, and nothing when there is no light cone. Not on the bench.
- **Trial, Upcoming and friend-picker tiles:** no light cone.
- **▲ badge:** where a light cone (or "+") is shown it moves to the top left, just below T or F when there is one. Elsewhere it stays put.
- **Team number:** removed from the bottom of the character tiles (too many numbers). The gold border and ✓ still show who is placed, and the team stays in the hover / screen-reader text.

## Trial characters you own
- Tapping or dragging one from the Trial row adds your own copy, with your Eidolon and light cone. A short message says: "Added your own Robin. Tap the light cone to use the trial."
- The picker then has a **Mine / Trial** switch at the top. Trial shows the T and no Eidolon, and keeps its own light cone.
- Trials you don't own work as today. Teams already saved keep the version they have.

## Picker
- One popup for both: E? and E0-E6 at the top (not for the trial version), then the light cone. Changing the Eidolon in a team changes it in My characters; the friend's stays in the plan (no dropdown in the Friend section).
- Opens on the character's own path. Path buttons switch to any other path; the character's own path has a gold dot. No note about the passive.
- 5★ first, then 4★, then 3★, newest first. All shown at once, never a scrolling box inside the page.
- S1-S5 and Remove. A newly picked light cone starts at S1. Name on hover / long press.

## Saving
- One light cone per character, used in every plan. Trailblazer paths each keep their own.
- The friend's and trial versions' light cones are saved in the plan, start empty, and can be picked by hand. Your own copy of a trial character uses your light cone.
- Unticking a character and ticking it again brings its light cone back, as Eidolon does.

## Import
- HoYoLAB and both scanners give each character its equipped light cone, including one from another path.
- **Replace** makes all light cones match the file. **Add and update only** changes only the characters in the file.
- A character with nothing equipped in the file ends up with none.
- A scanner file with no light cones at all (that scan was turned off) leaves yours alone.
- A light cone newer than our data is saved but not shown; it appears once `npm run data:characters` adds it (changed 22/12/2026).
- Players who imported before this need to import once more. The What's new card says so.

## Links
- Plan links carry the light cones of the characters in teams. While viewing someone's plan you see theirs; yours don't change.
- The link for another device carries all your light cones, and a different light cone counts as a change there.
- Old links open as before, without light cones.

## Data
- `npm run data:characters` also fetches the light cone list and pictures from StarRailRes (172 today, about 5 MB, loaded only when shown). `UPDATING.md` §2 says so.
- Works with paths we don't know yet the same way characters do: the script stops with `Unknown path`.

## Tests
- Import: each file type, another-path cone, nothing equipped, unknown cone, scan without light cones, Replace and Add and update.
- Saving and links: old saved data and old links, round trips, a shared plan leaving yours unchanged.
- Picker: own path first, switching path, S level, Remove; tapping the light cone doesn't remove the character or start a drag.
- Owned trials: tap and drag add your own copy, the switch both ways, saved plans unchanged, trials you don't own unchanged.
- In the browser at PC and phone width, including the Overview image. One real HoYoLAB response from the owner before release, since the import shape was only checked against public code.

## Left to the builder
File layout, storage keys, and how links pack the light cones.
