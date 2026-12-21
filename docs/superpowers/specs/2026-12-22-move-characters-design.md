# Move characters to another device

**Why:** a player asked by feedback (21/12/2026) for a way to use their hand-ticked characters in another browser or device. Today a share link carries the sender's characters, but "Save as my plan" saves only the plan.

**Goal:** move the My characters list, Eidolons included, in a few taps on PC or iPhone.
**Non-goals:** moving plans (the share link does that), accounts or automatic sync, a backup file.
**Must never happen:** opening a link changes someone's list without them agreeing.

## Approaches
Mockup: `design/move-characters-options.html`.
- **A. Characters link (picked):** made for this one job, no files, no server storage.
- **B. Save a file:** what the player literally asked for and a backup too, but slow on iPhone.
- **C. Save characters from a plan share link:** moves both at once, but everyone opening a friend's plan could overwrite their own list.

## Old device
- My characters gets a button **Copy link for another device**, next to Clear all. Disabled when nothing is ticked.
- It copies the link and says "Link copied. Open it on your other device." If copying is blocked, the link is shown in a box to select and copy.
- The link is `<site>/#chars=<packed list>`: a version number plus the list in the same packed form share links use. The part after `#` is never sent to the server. It never expires and holds the list as it was when copied.

## New device
Opening the link shows a pop-up. Nothing is saved until a button is pressed.

| This device has | Pop-up | Buttons |
|---|---|---|
| No characters | Add these 42 characters to this device? | **Add 42 characters**, Cancel |
| Some characters | The same, plus "You have 10 ticked here. 34 new, 2 not in the link." | **Add and update**, Replace (removes 2), Cancel |
| The same list | This device already has all of these. | **Close** |
| The same and more | This device already has all of these, plus 2 not in the link. | **Close**, Replace (removes 2) |

- **Add and update** keeps everything ticked, adds the missing ones, and uses the link's Eidolon when it has one (same rule as a scanner import).
- **Replace** makes the list match the link. It is hidden when it would remove nothing.
- Either choice ends with a toast "Characters saved." and the `#chars=` part leaves the address bar. Cancel and Close clear it too.
- Pasting the link into the import box in My characters asks the same question there. This covers iPhone chat apps that open links in their own browser, which saves separately from Safari.
- While this pop-up is open, the first-visit My characters window and the What's new card stay closed.
- Opening a link while the site is already open in that tab works too (the page listens for the address change).

## Problems
- Broken or newer-version link: toast "This characters link is broken or from a newer version." Nothing changes.
- Characters this site version doesn't know are skipped, and the pop-up says how many.
- A changed Eidolon counts as a difference, so "already has all of these" shows only when nothing would change.

## Tests
- Link round trip with Eidolons, unknown Eidolons, broken text, newer version, and unknown characters.
- Pop-up: each table row, each button, and nothing saved on Cancel.
- Paste into the import box; existing HoYoLAB, scanner and `#plan=` behaviour unchanged.
- In the browser at PC and phone width.

## Left to the builder
File layout, and sharing the packing code and the confirm wording with the existing share and import code.
