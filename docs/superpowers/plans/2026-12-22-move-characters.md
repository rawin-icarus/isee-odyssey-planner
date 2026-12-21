# Characters link Implementation Plan

**Goal:** Move the My characters list to another device with a link that asks before changing anything.
**Spec:** `docs/superpowers/specs/2026-12-22-move-characters-design.md`
**Architecture:** `src/plan/charsLink.ts` writes and reads `#chars=`; `CharsOffer` is the one question, used inside a pop-up (link opened) and inside the import box (link pasted). No server, no new dependencies.

## Review Focus
- Chat apps that percent-encode the link or add text after it: still reads.
- This device has everything in the link and more: say so, don't offer an "add" that does nothing.
- Link opened while My characters is open: only the question shows.
- Cancel on a first visit: My characters opens as usual.
- Every character unknown: treated as a newer-version link.

### Task 1: the link
**Files:** create `src/plan/charsLink.ts` + test; export `packBox`, `unpackBox` from `src/plan/share.ts`.
**Produces:** `charsLink(owned: OwnedMap, base: string): string`; `readChars(text: string, catalog: Catalog): { status: 'none' } | { status: 'broken' } | { status: 'ok'; owned: OwnedMap; unknownIds: string[] }`; `CHARS_BROKEN` (the message).
- [x] Tests fail, implement, tests pass, commit

### Task 2: the question, pop-up, copy button, paste
**Files:** create `src/ui/CharsOffer.tsx` (`CharsOffer`, `CharsDialog`) + test; modify `ImportBox.tsx`, `MyCharacters.tsx`, `App.tsx`, `usePlanner.ts` (export `clearHash`), `app.css`.
**Consumes:** Task 1, `diffOwned`, `mergeOwned`.
- [x] Tests for every row of the spec's table, copy and blocked copy, paste, hashchange, broken link; fail, implement, pass, commit

### Task 3: check and ship
- [ ] `npm run build`, `npm run lint`, browser at PC and phone width, merge, push, check live
