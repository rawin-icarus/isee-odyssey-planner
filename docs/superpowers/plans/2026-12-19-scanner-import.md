# Scanner import Implementation Plan

> Run natively in one session, test-first. Steps use checkboxes.

**Goal:** the import box also accepts exports from reliquary-archiver and Kel-Z's HSR Scanner.
**Architecture:** `parseImport` reads the JSON once to see which format it is, then calls `parseScan` or the existing `parseHoyolab`. `ImportBox` shows a second confirm when a possibly partial scan is missing ticked characters.
**Tech Stack:** React 19, TypeScript, Vitest.
**Spec:** `docs/superpowers/specs/2026-12-19-scanner-import-design.md`

## Global Constraints
- HoYoLAB import keeps its behaviour; only the not-JSON message changes.
- Nothing is uploaded. Only `source`, `characters[].id`, `characters[].eidolon` are read.
- Copy is taken word for word from the spec. No account data in fixtures.

## Review Focus
- First import with nothing ticked (`owned` null): plain confirm, no "missing" warning.
- Scan Eidolon unknown while ours is known: keep ours.
- `characters` missing, null, empty, or holding junk entries: the "no characters" message, no crash.
- Other JSON (neither format): the same HoYoLAB message as today.
- Cancel: the list does not change.

### Task 1: parser
**Files:** create `src/import/scanner.ts`, `src/import/parseImport.ts`, `src/import/parseImport.test.ts`; modify `src/import/hoyolab.ts` (message), `hoyolab.test.ts`.
**Produces:**
- `isScan(json: unknown): json is Scan`, `parseScan(scan: Scan, catalog: Catalog): ImportResult`
- `parseImport(text: string, catalog: Catalog): ImportResult & { maybePartial?: boolean }` (true unless HoYoLAB or `reliquary_archiver`)
- `mergeOwned(prev: OwnedMap, scan: OwnedMap): OwnedMap`
- [ ] Failing tests, implement, pass

### Task 2: import box
**Files:** modify `src/ui/ImportBox.tsx`, `src/ui/MyCharacters.test.tsx`.
- [ ] Failing tests for the extra line, all three Kel-Z buttons, archiver and first import; implement; pass

### Task 3: verify and ship
- [ ] All tests, `tsc -b`, build, browser check with Kel-Z's published sample, push, check live
