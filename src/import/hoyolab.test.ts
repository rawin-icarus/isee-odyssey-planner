import sampleJson from './__fixtures__/avatar-info.sample.json'
import type { Catalog, Character } from '../data/types'
import { diffOwned, parseHoyolab } from './hoyolab'

const sample = JSON.stringify(sampleJson, null, 2)
const catalogWith = (ids: string[]): Catalog =>
  new Map(ids.map(id => [id, { id, name: id, rarity: 5, element: 'Fire', path: 'Harmony', icon: '' } as Character]))
const cat = catalogWith(['1310', '1005'])

test('reads owned and eidolon', () => {
  expect(parseHoyolab(sample, cat)).toEqual({ ok: true, owned: { '1310': 2, '1005': 0 }, unknownIds: ['99999'] })
})
test('surrounding whitespace is fine', () => {
  expect(parseHoyolab(`\n  ${sample}  \n`, cat).ok).toBe(true)
})
test('odd rank becomes null', () => {
  const text = JSON.stringify({ retcode: 0, data: { avatar_list: [{ id: 1310, rank: 9 }] } })
  expect(parseHoyolab(text, cat)).toEqual({ ok: true, owned: { '1310': null }, unknownIds: [] })
})
test('cut-off text', () => {
  expect(parseHoyolab(sample.slice(0, 200), cat)).toEqual({
    ok: false, error: "That isn't the HoYoLAB response. Copy everything from the avatar/info request's Response tab.",
  })
})
test('html error page', () => {
  expect(parseHoyolab('<!DOCTYPE html><html>', cat).ok).toBe(false)
})
test('logged out', () => {
  expect(parseHoyolab('{"retcode":-100,"message":"Please login","data":null}', cat)).toEqual({
    ok: false, error: 'HoYoLAB returned an error (retcode -100). Refresh Battle Chronicle while logged in and copy again.',
  })
})
test('wrong request (index)', () => {
  expect(parseHoyolab('{"retcode":0,"data":{"stats":{},"avatar_list":null}}', cat)).toEqual({
    ok: false, error: 'No character list found. Make sure you copied the avatar/info request, not another one.',
  })
})
test('JSON that is not an object', () => {
  expect(parseHoyolab('[1,2,3]', cat).ok).toBe(false)
})
test('diff', () => {
  expect(diffOwned({ a: 0, b: 1 }, { b: 2, c: null })).toEqual({ added: ['c'], removed: ['a'] })
})
