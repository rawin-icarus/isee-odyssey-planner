import sampleJson from './__fixtures__/avatar-info.sample.json'
import type { Catalog, Character } from '../data/types'
import { mergeOwned, parseImport } from './parseImport'

const cat: Catalog = new Map(['1310', '1005'].map(id =>
  [id, { id, name: id, rarity: 5, element: 'Fire', path: 'Harmony', icon: '' } as Character]))
const scan = (source: string, characters: unknown) =>
  JSON.stringify({ source, build: 'v1', version: 4, metadata: { uid: null }, light_cones: [], relics: [], characters })
const NO_CHARS = 'This scan has no characters. Turn on character scanning in the tool and export again.'

test('Kel-Z scan is read and marked as maybe partial', () => {
  const text = scan('HSR-Scanner', [{ id: '1310', name: 'Firefly', eidolon: 2 }, { id: '1005', eidolon: 0 }, { id: '99999', eidolon: 1 }])
  expect(parseImport(text, cat)).toEqual({ ok: true, owned: { '1310': 2, '1005': 0 }, unknownIds: ['99999'], maybePartial: true })
})
test('reliquary-archiver scan is complete', () => {
  expect(parseImport(scan('reliquary_archiver', [{ id: '1310', eidolon: 6 }]), cat))
    .toEqual({ ok: true, owned: { '1310': 6 }, unknownIds: [], maybePartial: false })
})
test('unknown tool with the same format is treated as maybe partial', () => {
  expect(parseImport(scan('other-tool', [{ id: '1310', eidolon: 1 }]), cat)).toMatchObject({ ok: true, maybePartial: true })
})
test('invalid eidolon becomes unknown', () => {
  expect(parseImport(scan('HSR-Scanner', [{ id: '1310', eidolon: 7 }, { id: '1005' }]), cat))
    .toMatchObject({ owned: { '1310': null, '1005': null } })
})
test.each([[[]], [null], [undefined], ['x'], [[null, {}, 5]]])('scan without characters: %j', characters => {
  expect(parseImport(scan('HSR-Scanner', characters), cat)).toEqual({ ok: false, error: NO_CHARS })
})
test('HoYoLAB response still works and is not partial', () => {
  expect(parseImport(JSON.stringify(sampleJson), cat))
    .toEqual({ ok: true, owned: { '1310': 2, '1005': 0 }, unknownIds: ['99999'], maybePartial: false })
})
test('HoYoLAB errors pass through', () => {
  expect(parseImport('{"retcode":-100}', cat)).toMatchObject({ ok: false, error: expect.stringContaining('retcode -100') })
})
test.each(['<html>', '[1]', 'null', '{"source":"HSR-Sc'])('not a supported file: %s', text => {
  expect(parseImport(text, cat)).toEqual({
    ok: false, error: "That isn't a HoYoLAB response or a scanner file. Copy everything from the avatar/info request's Response tab, or use the scanner's .json file.",
  })
})
test('merge keeps ticked characters and known Eidolons', () => {
  expect(mergeOwned({ a: 1, b: 2, c: 3 }, { b: 4, c: null, d: 0 })).toEqual({ a: 1, b: 4, c: 3, d: 0 })
})
