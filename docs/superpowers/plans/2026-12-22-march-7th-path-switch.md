# March 7th path switch: plan

**Spec:** `docs/superpowers/specs/2026-12-22-march-7th-path-switch-design.md`. Built in one session, test-first, committed on `main`, not pushed until the owner says so.

**Interfaces** (`src/data/multiPath.ts`, renamed from `trailblazer.ts`)
- `MULTI_PATH = ['Trailblazer', 'March 7th']`; `multiPathName(c): string | null`
- `pathsOf(catalog, c): Character[]` released paths `c` can switch to (a Trailblazer: one gender), by id
- `ownedPaths(owned, catalog, name): Character[]` the same for the one you own, `[]` when none
- `withAllPaths(owned, catalog): Set<string>` (was `withTrailblazers`); `tbIsMale` unchanged
- `isOtherPath(id, file, catalog): boolean` not in the file, but another path of the character is
- `countCharacters(ids, catalog): number`

## Tasks
1. **Data.** `mapCharacter` names March 7th by path; `characters.json` matches; helpers above. Test that only Trailblazer's two genders share a name, so a future multi-path character is noticed.
2. **Rules and plan.** `otherPathInRoster`, `onlyOne(name)`, problem kind `twoPaths`, action `setPath`. `setPath` to a path already in the plan changes nothing.
3. **Roster.** One card and badge per multi-path character; filters look at every path before it is placed. `PathMenu` label "Change March 7th path"; `period` optional.
4. **My characters.** One card per character, ♂/♀ until ticked, count, Eidolon and light cone per path, untick and re-tick restore every path.
5. **Import and bench.** Replace keeps the other path's Eidolon and light cone. Bench shows one card.
6. **Checks.** `npm test`, `npm run lint`, `tsc -b`, `npm run test:safari`, phone and PC pictures. One line in `UPDATING.md` and `CLAUDE.md` pointers left to the owner.

## Review focus (each has a test)
- An old plan or link with both forms: opens, one warning, and the badge can't make the same card appear twice.
- Only The Hunt imported in Period 1: the card starts on Preservation.
- Owning both Trailblazer genders: one click unticks both.
- A light cone set for a path that isn't in the owned list survives an import.
- Filtering by The Hunt still finds March 7th.
