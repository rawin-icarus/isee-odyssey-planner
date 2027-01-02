# Custom Trial, Fortune and Fairwind characters: design

Date: 02/01/2027 · Status: approved by the user 02/01/2027 · Layout A picked from mockups (02/01/2027)

## Why
A player asked to change these three lists. Custom already lets players change bans and enemies, so with this they can plan for a whole future period. This replaces the 19/12/2026 decision to leave them out of Custom.

## Goals
- In Custom, choose which characters are Trial, Fortune and Fairwind.
- The real period plan is never touched, and old plans and links open as before.

## Non-goals
- No leaked lists from us: no presets, examples or suggestions. Custom starts from the official period's lists.
- What the Fortune buff does, changing the limits, stage formats.

## What players see
- **Window (layout A):** titled "Trial, Fortune and Fairwind", built like My characters. Three tabs with counts ("Trial 4/4"), one line saying what the tab means, the usual search and filters, and every character. Tap to add or remove; changes save at once.
- **Order:** the tab's own characters come first when it opens. Tiles don't move while you tap.
- **Opening it:** a button in the Custom pop-up, and "Change" next to "Trial characters" on Roster. Custom only.
- **Limits (the user's call):** the same sizes as the official period, so 4 Trial, 10 Fortune and 4 Fairwind in Period 1. Lists start full, so a player takes one out before adding another. Tapping when full says "Trial is full (4/4). Take one out first." Fewer is fine, even none.
- **Overlap:** a character can be in more than one list, as Lingsha is in Period 1.
- **Upcoming characters** can be picked (the user's call). One picked as a Trial shows in the Trial row only, not in Upcoming too.
- **Trailblazer:** one card per path, in the gender the player uses.
- **Reset:** "Reset to Period 1" in the window, for the open tab, greyed until that list was changed (hiding it made the page jump on phones).
- **Copy from Period 1** keeps the custom lists, as it keeps bans and enemies.

## Characters already in a team
Nobody is ever taken out (the user's call).

| Change | Result |
|---|---|
| Stops being a Trial, player owns them | Becomes their own copy |
| Stops being a Trial, not owned | Stays, marked as not owned |
| Becomes a Trial, player owns them | Stays their own copy; the Trial switch appears |
| Becomes a Trial, not owned | Becomes the trial version |
| Stops being Trial or Fairwind while banned | Stays, marked as banned |

A trial version's light cone is forgotten when the character stops being a Trial.

## Where it shows
Roster, Stages, Overview and its image, "Copy as text", share links and the friend picker all read these lists from the period, so they follow. My characters shows no Trial, Fortune or Fairwind marks today and stays as it is.

## Approaches
1. **Optional lists in the custom plan (chosen).** The helper that swaps custom bans and enemies into the period also swaps these, so every page follows without its own change.
2. Marks stored on each character. Every page and rule would need to learn a second source.
3. A full period editor. Much more work, and nobody asked for it.

## How it works
- A custom plan gets an optional `specials`: `trials`, `fortune` and `fairwind`, each a list of character ids. Only changed lists are stored; an empty list means none.
- Saved and shared data get one optional field. Wrong types, repeats and anything over the limit are dropped.
- Places that tidy own copies and trial light cones must use the custom Trial list, including on load and when a shared plan is saved. Otherwise a reload would lose them.
- Temporary ids of upcoming characters are swapped for the real ones in these lists on patch day, like everywhere else.
- What's new card, the Custom tip, README and CLAUDE.md are updated.

## Testing
Tests first: lists swapped in for custom plans only, limits, every row of the table above, reset, copy, reload, share round trip, old links, bad data, patch-day ids. Then a look at every page at desktop and phone width.
