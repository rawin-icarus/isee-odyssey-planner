import { DISCORD_MAX, MESSAGE_MAX, parsePayload, TYPE_LABEL } from './payload'

const ORIGIN = 'https://site.dev'
const ok = { type: 'bug', message: ' hi ', token: 't' }

describe('parsePayload', () => {
  it('trims and fills optional fields', () => {
    expect(parsePayload(ok, ORIGIN)).toEqual({ type: 'bug', message: 'hi', discord: '', planUrl: '', token: 't', website: '' })
  })

  it('rejects invalid input', () => {
    expect(parsePayload({ ...ok, type: 'rant' }, ORIGIN)).toBeNull()
    expect(parsePayload({ ...ok, message: '   ' }, ORIGIN)).toBeNull()
    expect(parsePayload({ ...ok, message: 'x'.repeat(MESSAGE_MAX + 1) }, ORIGIN)).toBeNull()
    expect(parsePayload({ ...ok, discord: 'x'.repeat(DISCORD_MAX + 1) }, ORIGIN)).toBeNull()
    expect(parsePayload('nope', ORIGIN)).toBeNull()
    expect(parsePayload(null, ORIGIN)).toBeNull()
    expect(parsePayload({ type: 'bug', message: 'hi' }, ORIGIN)).toBeNull()
    expect(parsePayload({ ...ok, discord: 42 }, ORIGIN)).toBeNull()
  })

  it('accepts a message of exactly the max length', () => {
    expect(parsePayload({ ...ok, message: 'x'.repeat(MESSAGE_MAX) }, ORIGIN)?.message).toHaveLength(MESSAGE_MAX)
  })

  it('accepts the link of a full plan with long notes', () => {
    const planUrl = `${ORIGIN}/#plan=${'x'.repeat(9000)}`
    expect(parsePayload({ ...ok, planUrl }, ORIGIN)?.planUrl).toBe(planUrl)
    expect(parsePayload({ ...ok, planUrl: planUrl + 'x'.repeat(1000) }, ORIGIN)).toBeNull()
  })

  it('only keeps plan links for this site', () => {
    expect(parsePayload({ ...ok, planUrl: 'https://evil.example/#plan=x' }, ORIGIN)).toBeNull()
    expect(parsePayload({ ...ok, planUrl: 'https://site.dev/#plan=abc' }, ORIGIN)?.planUrl).toBe('https://site.dev/#plan=abc')
    expect(parsePayload({ ...ok, planUrl: 'https://site.dev.evil.example/#plan=abc' }, ORIGIN)).toBeNull()
  })

  it('still parses a filled honeypot', () => {
    expect(parsePayload({ ...ok, website: 'spam.example' }, ORIGIN)?.website).toBe('spam.example')
  })

  it('rejects inherited object keys as a type', () => {
    for (const type of ['constructor', 'toString', '__proto__']) expect(parsePayload({ ...ok, type }, ORIGIN)).toBeNull()
  })

  it('keeps the Discord name on one line', () => {
    expect(parsePayload({ ...ok, discord: 'kai\nPlan: https://evil.example/' }, ORIGIN)?.discord).toBe('kai Plan: https://evil.example/')
  })

  it('labels types', () => {
    expect(TYPE_LABEL).toEqual({ bug: 'Bug', idea: 'Idea', other: 'Other' })
  })
})
