# Scanner import design (19/12/2026)

**Why:** feedback asked for it. People who already export their account with a scanner can skip the F12 steps on HoYoLAB.

**Goal:** the import box in My characters also accepts a .json from **reliquary-archiver** or **Kel-Z's HSR Scanner**, and works out which file it got.

**Non-goals:** light cones, relics, levels, reliquary-archiver's live import, links to or instructions for the tools.

**Must not happen:** HoYoLAB import behaves differently; a partial scan silently un-ticks characters; anything is uploaded.

## The files
Both tools write the same shape (checked in their public repos, format version 4):
`{ source, build, version, metadata, light_cones, relics, characters: [{ id: "1310", name, path, level, ascension, eidolon, ... }] }`
- `source` is `"HSR-Scanner"` or `"reliquary_archiver"`.
- `id` is the game's character id, the same one we use. `eidolon` is 0-6.
- Only `source`, `characters[].id` and `characters[].eidolon` are read.

## Behaviour
- **Layout (option A, `design/import-options.html`):** the HoYoLAB steps stay. One line above the box: "Already use **reliquary-archiver** or **Kel-Z's HSR Scanner**? Drop its .json file here instead." The placeholder mentions both kinds of file. Paste, drop and Choose file all work.
- **HoYoLAB and reliquary-archiver:** the same confirm as today (Replace / Cancel).
- **Kel-Z:** scans can be partial (level and rarity filters). If characters you ticked are missing from it, the confirm says "This scan is missing N characters you have ticked. +M new." with **Add and update only** (main button), **Replace (removes N)** and **Cancel**. If nothing is missing: the same confirm as today.
- **Add and update only:** keeps every ticked character, adds the new ones, and takes the scan's Eidolon where it has one.
- **Same format, unknown `source`:** treated like Kel-Z, the safer choice.
- **Characters newer than our data:** skipped and counted, as today. An invalid Eidolon becomes unknown, as today.

## Errors (the list never changes)
- No characters in the scan: "This scan has no characters. Turn on character scanning in the tool and export again."
- Not JSON: the message now covers both: "That isn't a HoYoLAB response or a scanner file. Copy everything from the avatar/info request's Response tab, or use the scanner's .json file."
- HoYoLAB's other messages stay as they are.

## Approaches
1. **Separate scanner parser plus a small detector in front (chosen).** The HoYoLAB parser stays as it is, apart from the not-JSON message.
2. One parser for every format: less code, but mixes HoYoLAB's error rules with the scanners'.
3. Let the user choose the file type: no detection, but an extra step and a way to get it wrong.

## Testing
- Parser and dialog tests, written first. Existing HoYoLAB tests stay, with only the not-JSON message updated.
- Small made-up fixtures for both tools, with no account data.
- A manual run with Kel-Z's published sample export (43 characters). It is not copied into the repo.
- reliquary-archiver is checked against its source code only, until we get a real export.
