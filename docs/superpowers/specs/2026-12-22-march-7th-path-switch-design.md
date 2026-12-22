# March 7th: one character with a path switcher (2026-12-22)

Extends `2026-12-18-trailblazer-path-switch-design.md`: same switch, now for March 7th too, and also in My characters.

## Why
`1001` (Preservation, Ice) and `1224` (The Hunt, Imaginary) were two entries that looked the same. In the game she is one
character: you can't use both paths at once. Each path has its own Eidolons, light cone, relics and traces.
Trailblazer names were also cut off before the path in My characters.

## Decided by the user (22/12/2026)
- **One March 7th per roster**, friend pick included: "Only one March 7th per roster". The mode isn't out, so this is our best guess, as for Trailblazer.
- **Owning one path = owning both.**
- **Old plans and links with both forms** open unchanged, with a warning on the second one. Nothing is removed.
- **My characters: one card per character** (option B, `design/march-options.png`): short name, gold path badge. This replaces the Trailblazer design's "no change to My characters".
- **Trailblazer gender:** option A (`design/gender-options.png`). Until you tick one, My characters shows two cards, Trailblazer ♂ and ♀. Tick yours and the other goes away; untick to change. If you own both, the lowest id decides, as before.

## Behaviour
- **Roster:** one March 7th card with the path badge, on the card and in the team box. Switching keeps the spot, the stages and single-stage swaps. Before placing, the badge only changes the card.
- **Bans:** as for Trailblazer. In Period 1 The Hunt is greyed out in the menu, so the card starts on Preservation, even if you only imported The Hunt. Custom bans mark it but let you pick it.
- **Eidolon and light cone:** one per path. A path you have no Eidolon for shows "E?" in My characters.
- **My characters:** the badge chooses which path's Eidolon and light cone you see and set. It doesn't change any team. Ticking or unticking is for the whole character; Eidolons are remembered as today. The "owned" number counts characters, not paths.
- **Filters:** a path or element filter finds the character if any of their paths match, and shows that path (My characters, and the Roster card before it is placed).
- **Import with Replace:** if the file has only one path of a character, what you set by hand for their other paths is kept.
- **Overview bench:** one card per character, and none when they are already in a team.
- **Friend picker:** still one tile per path, since you borrow one path.

## Approaches
- **Extend the Trailblazer switch to a list of characters with several paths** (picked): one set of rules, a later character is one more name in the list.
- A second switch just for March 7th: same code twice.
- Merge the two entries into one character with a path field: every saved plan, link and import would need converting, for the same result on screen.

## How (builder's calls)
- `mapCharacter` names her "March 7th (Preservation)" and "March 7th (The Hunt)", the way Trailblazer is named, so tooltips, messages and screen readers say which one. Ids don't change, so saved data isn't touched.
- `src/data/trailblazer.ts` becomes `src/data/multiPath.ts` and works on both characters. The plan action `setTrailblazerPath` becomes `setPath`.
- `PathMenu` is reused as is; without a period (My characters) it shows no bans.

## Tests
Rules, plan action, menu and bans for March 7th beside the Trailblazer ones; an old plan and an old share link with both forms; import keeping the other path; My characters card, count, filters and Eidolon per path; bench.
