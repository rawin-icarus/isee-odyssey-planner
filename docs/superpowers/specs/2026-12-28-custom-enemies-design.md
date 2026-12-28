# Custom enemies: design

Date: 28/12/2026 · Status: waiting for the user's approval · Picker layout A picked from mockups (28/12/2026)

## Why
Many players ask for leaked beta line-ups. The site stays leak-free, but players can set up the stages themselves and share the result. This changes one part of the 25/12/2026 decision (extras design): custom enemies are now in. Leaked data is still out.

## Goals
- In custom mode, choose the enemy of any stage from released elite and boss enemies.
- A "?" enemy for anything not in the list: the player types the name.
- Never touch the real period plan.

## Non-goals
- **No leaked data from us:** no leaked line-up as a default, preset or example, not even a partial one, and no unreleased enemies in the list. Which enemy is on which stage is itself the leak.
- Buffs, stage formats, custom numbers of stages, normal enemies, editing the weaknesses of a listed enemy.

## What players see
- **Mode:** "Custom bans" in the period dropdown becomes "Custom", with the same CUSTOM badge and its own saved plan. It starts with the official period's enemies.
- **Opening it:** in Custom, the enemy picture on a stage card (Stages tab) is a button that opens the picker. In the real period nothing changes.
- **Picker (layout A):** like the light cone picker. Pictures only, 7 per row, no inner scroll on a normal screen. Elite / Boss tabs, a search box and a weakness filter. The name shows at the top once picked, on hover, and on long press.
- **Which tab opens first (the user's call):** normal stages open on Elite; elite and boss stages open on Boss. All 9 official elite and boss stages use enemies from the Boss list. Both tabs always work on every stage. The stage tags keep the game's own words (Normal, Elite, Boss).
- **Normal stages** stay "Normal wave" until the player picks something.
- **"?" enemy:** first in both tabs, with our own "?" icon. Name (up to 40 characters) and weaknesses are both optional. No name shows "Unknown enemy"; no weaknesses hides that row.
- **Search:** finds part of the official name, a nickname, or a name typed without accents ("Samvartasthayi").
- **Short names:** a stage card shows the short name when there is one ("Nikador", "Pom-Pom"), because long official names get cut off on phones. The picker shows the official name too.
- **Reset:** in the picker, for that stage. In the bans pop-up, "Reset enemies" for all of them, only when something was changed.
- **Copy from Period 1** keeps the custom enemies, as it keeps the custom bans.
- Custom enemies show everywhere the period's enemies do: stage cards, route map, enemy strip, Overview, its image, "Copy as text" and share links.

## The list (sorted by the user, 28/12/2026)
- 52 elite and 45 boss enemies from the HSR Wiki, already credited in the footer. 25 special versions were left out.
- "Dark SAM" and "Harbinger of Death: Swarm Nightmare" are the same enemy: one entry, both names found by search.
- Weaknesses and resistances are the wiki's, shown with the existing "Usual values, may differ in this mode".
- No weakness row: Canvas Peacock, Cirrus, Doomsday Beast, Nikador (The Giver), The Past, Present, and Eternal Show.
- 90 pictures (some enemies share one), about 1 MB, downloaded once with the user's permission.

### Nicknames
| Search for | Finds |
|---|---|
| Nikador | The Giver, Master of Legions, Lance of Fury; Savage God, Mad King, Incarnation of Strife |
| Dark SAM | Harbinger of Death: Swarm Nightmare |
| Sunday | "Harmonious Choir" The Great Septimus |
| Aquila | Sublime, Radiant, Avatar of the Sky; Decimator, Karma of Daythunder, Eye of Twilight |
| Lygus | First Genius, Entelechy, Zandar |
| Phainon, Khaslana | Flame Reaver of the Deepest Dark |
| Fulwish | Paramount Bliss Inverted: Illwish Archlotus |

Names already inside the official one (Hoolay, Kafka, Aventurine, Irontomb, Phantylia...) need no nickname. The user may add more.

## Approaches
1. **Enemies as an optional part of the custom plan (chosen).** The one helper that swaps custom bans into the period also swaps the enemies, so every page that shows an enemy works without changes. Safe for the real plan.
2. A separate "Custom enemies" mode. Cleaner name, but players who want both bans and enemies could not have them together.
3. A full period editor (stages, trials, Fortune). Much more work and nobody asked for it.

## How it works
- A custom plan gets optional `enemies`: stage id → a listed enemy's id, or `{ name, weaknesses }` for "?". Only changed stages are stored.
- Saved and shared data get one optional field each. Old plans and links open exactly as before.
- Anything unknown in a saved plan or link is dropped: unknown stage or enemy ids, wrong types, unknown elements. Typed names are cut to 40 characters and shown as plain text only.
- Enemies live in one data file with stable ids. A small script adds new ones from the wiki after each patch: it skips anything the wiki marks as upcoming and lists what is new for the user to sort. `UPDATING.md` gets the step.

## Risks
- Players can type leaked names or rebuild a leaked line-up, and short links store that for a year. Notes and team names already allow free text, so this is not a new kind of risk. The owner should not make or post such links.
- A picture may fail to match its enemy: checked by a test that every listed picture file exists.

## Testing
Tests first: listed and "?" enemies swapped in only for custom plans, real plan unchanged, reset, copy, share round trip, old links, bad data, search (nickname, accents), which tab opens. Then a check in the browser at desktop and phone width.
