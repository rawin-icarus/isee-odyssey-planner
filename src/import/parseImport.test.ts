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
    ok: false, error: "That isn't a HoYoLAB response or a scanner file. Right-click the info? request → Copy → Copy response (if there are two, try the other one), or use the scanner's .json file.",
  })
})
test('merge keeps ticked characters and known Eidolons', () => {
  expect(mergeOwned({ a: 1, b: 2, c: 3 }, { b: 4, c: null, d: 0 })).toEqual({ a: 1, b: 4, c: 3, d: 0 })
})

const lc = (o: object) => ({ id: '23025', level: 80, superimposition: 1, location: '1310', ...o })
const withCones = (light_cones: unknown) => {
  const r = parseImport(JSON.stringify({ source: 'reliquary_archiver', characters: [{ id: '1310', eidolon: 0 }, { id: '1005', eidolon: 0 }], light_cones }), cat)
  return r.ok ? r.cones : r
}
test('a scan gives each character its light cone, whatever its path', () => {
  expect(withCones([lc({}), lc({ id: '21004', superimposition: 5, location: '1005' }), lc({ id: '20000', location: '' })]))
    .toEqual({ '1310': { id: '23025', s: 1 }, '1005': { id: '21004', s: 5 } })
})
test('a light cone with bad data is skipped', () => {
  expect(withCones([lc({}), lc({ id: 'x', location: '1005' }), lc({ superimposition: 9, location: '1005' }), null])).toEqual({ '1310': { id: '23025', s: 1 } })
})
test('a light cone newer than our data is kept, to show once the data is updated', () => {
  expect(withCones([lc({ id: '99999' })])).toEqual({ '1310': { id: '99999', s: 1 } })
  expect(hoyo([{ id: 99999, rank: 3 }, null])).toEqual({ '1310': { id: '99999', s: 3 } })
})
test.each([[[]], [undefined], ['x'], [[lc({ location: '' })]], [[lc({ location: '99999' })]]])('a scan with nothing usable says nothing about light cones: %j', list => {
  expect(withCones(list)).toBeUndefined()
})
const hoyo = (equips: unknown[]) => {
  const r = parseImport(JSON.stringify({ retcode: 0, data: { avatar_list: ['1310', '1005'].map((id, i) => ({ id: Number(id), rank: 0, equip: equips[i] })) } }), cat)
  return r.ok ? r.cones : r
}
test('HoYoLAB gives the equipped light cone; nobody equipped says nothing', () => {
  expect(hoyo([{ id: 23025, level: 80, rank: 2, name: 'x' }, null])).toEqual({ '1310': { id: '23025', s: 2 } })
  expect(hoyo([{}, null])).toBeUndefined()
  expect(hoyo([undefined, undefined])).toBeUndefined()
})

test.each([
  ['an empty HoYoLAB list', JSON.stringify({ retcode: 0, data: { avatar_list: [] } }), 'No characters found, so nothing was changed.'],
  ['a HoYoLAB list with only unknown ids', JSON.stringify({ retcode: 0, data: { avatar_list: [{ id: 99999, rank: 0 }] } }), 'No characters found that this site knows, so nothing was changed. 1 not recognised (newer than our data).'],
  ['a scan with only unknown ids', scan('reliquary_archiver', [{ id: '99998' }, { id: '99999' }]), 'No characters found that this site knows, so nothing was changed. 2 not recognised (newer than our data).'],
])('%s is an error, never an offer to empty your list', (_name, text, error) => {
  expect(parseImport(text, cat)).toEqual({ ok: false, error })
})
