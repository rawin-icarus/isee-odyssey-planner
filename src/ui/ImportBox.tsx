import { useRef, useState } from 'react'
import { catalog as defaultCatalog } from '../data/catalog'
import { isOtherPath } from '../data/multiPath'
import type { Catalog } from '../data/types'
import { diffOwned } from '../import/hoyolab'
import { mergeOwned, parseImport } from '../import/parseImport'
import { mergeCones, pickCones, type ConeMap } from '../plan/cones'
import { CHARS_BROKEN, readChars } from '../plan/charsLink'
import type { OwnedMap } from '../plan/storage'
import { CharsOffer } from './CharsOffer'

/** missing: ticked characters a possibly partial scan leaves out. Above 0, adding without removing is offered too. */
type Pending = { owned: OwnedMap; cones?: ConeMap; text: string; missing: number }

/** Real browser pictures for the steps people get stuck on, closed until asked for. */
function StepPicture({ what, src, alt, width, height }: { what: string; src: string; alt: string; width: number; height: number }) {
  const [open, setOpen] = useState(false)
  const text = open ? 'Hide picture' : 'Show me'
  return (
    <>
      <button type="button" className="linklike step-show" aria-expanded={open} aria-label={`${text}: ${what}`} onClick={() => setOpen(!open)}>{text}</button>
      {open && <img className="step-pic" src={src} alt={alt} width={width} height={height} />}
    </>
  )
}

export default function ImportBox({ owned, setOwned, cones = {}, catalog = defaultCatalog }:
  { owned: OwnedMap | null; setOwned: (o: OwnedMap, cones?: ConeMap) => void; cones?: ConeMap; catalog?: Catalog }) {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  /** A pasted characters link asks its own question. */
  const [link, setLink] = useState<{ owned: OwnedMap; cones?: ConeMap; unknown: number } | null>(null)
  const [done, setDone] = useState<string | null>(null)
  /** Phones and tablets only (see app.css): a PC always shows the import. */
  const [open, setOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const handle = (text: string) => {
    setDone(null)
    setLink(null)
    const l = readChars(text, catalog)
    if (l.status !== 'none') {
      setPending(null)
      setError(l.status === 'broken' ? CHARS_BROKEN : null)
      if (l.status === 'ok') setLink({ owned: l.owned, cones: l.cones, unknown: l.unknownIds.length })
      return
    }
    const r = parseImport(text, catalog)
    if (!r.ok) { setError(r.error); setPending(null); return }
    setError(null)
    // HoYoLAB lists only the path in use: what you set for the character's other paths stays.
    const other = (id: string) => isOtherPath(id, r.owned, catalog)
    const next = { ...Object.fromEntries(Object.entries(owned ?? {}).filter(([id]) => other(id))), ...r.owned }
    const nextCones = r.cones && { ...pickCones(cones, other), ...r.cones }
    const { added, removed } = diffOwned(owned ?? {}, next)
    const unknown = r.unknownIds.length ? ` ${r.unknownIds.length} not recognised (newer than our data).` : ''
    const missing = r.maybePartial ? removed.length : 0
    const question = missing
      ? `This scan is missing ${missing} character${missing === 1 ? '' : 's'} you have ticked. +${added.length} new.`
      : `Replace your owned list? +${added.length} added, −${removed.length} removed.`
    setPending({ owned: next, cones: nextCones, text: question + (r.cones ? ' Light cones are updated too.' : '') + unknown, missing })
  }
  const finish = (next: OwnedMap, nextCones?: ConeMap) => { setOwned(next, ...(nextCones ? [nextCones] : [])); setPending(null); setLink(null); setDone('Imported.') }
  const readFile = async (f: File | undefined) => { if (f) handle(await f.text()) }

  return (
    <div className={open ? 'import open' : 'import'}>
      <div className="import-phone">
        <p>Tap your characters below.</p>
        <p>Or import on a PC and open its characters link here.</p>
        <button type="button" className="linklike" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'} import steps</button>
      </div>
      <div className="import-head">
        <b>Import from HoYoLAB</b>
        <span className="muted">Read in your browser only. Nothing is uploaded.</span>
      </div>
      <ol className="import-steps">
        <li>Open your <a href="https://act.hoyolab.com/app/community-game-records-sea/rpg/index.html#/hsr" target="_blank" rel="noreferrer">HSR Battle Chronicle</a> on HoYoLAB.</li>
        <li>Press <kbd>F12</kbd>, open the <b>Network</b> tab and type <code>avatar/info</code> in the filter.</li>
        <li>Refresh the page. One request is left, starting with <code>info?</code>. <StepPicture what="the Network tab" src="/import/filter.webp" width={760} height={250}
          alt="The Network tab with avatar/info typed in the filter and one request listed, starting with info?" /></li>
        <li>Right-click it → <b>Copy</b> → <b>Copy response</b>. <StepPicture what="the right-click menu" src="/import/copy.webp" width={560} height={290}
          alt="The menu after right-clicking the request, with Copy open and Copy response highlighted" /></li>
        <li>Paste it below.</li>
      </ol>
      <p className="import-scanner muted">Already use <b>reliquary-archiver</b> or <b>Kel-Z's HSR Scanner</b>? Drop its .json file here instead. A <b>characters link</b> from your other device works here too.</p>
      <textarea
        aria-label="HoYoLAB response or scanner file"
        className="import-drop"
        placeholder="Paste or drop a HoYoLAB response, scanner .json file or characters link"
        value=""
        onChange={e => { if (e.target.value) handle(e.target.value) }}
        onPaste={e => { e.preventDefault(); handle(e.clipboardData.getData('text')) }}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); void readFile(e.dataTransfer.files?.[0]) }}
      />
      <div className="import-actions">
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Choose file</button>
        <input ref={fileRef} type="file" accept=".json,application/json,text/plain" hidden onChange={e => {
          void readFile(e.target.files?.[0])
          e.target.value = '' // or choosing the same file again does nothing
        }} />
        {error && <span className="err" role="alert">{error}</span>}
        {done && <span className="ok">{done}</span>}
      </div>
      {link && (
        <div className="confirm">
          <CharsOffer owned={owned} incoming={link.owned} cones={cones} incomingCones={link.cones} unknown={link.unknown} onSave={finish} onCancel={() => setLink(null)} />
        </div>
      )}
      {pending && (
        <div className="confirm">
          <span>{pending.text}</span>
          {pending.missing > 0 && <button type="button" className="btn primary" onClick={() => finish(mergeOwned(owned ?? {}, pending.owned), pending.cones && mergeCones(cones, pending.cones, Object.keys(pending.owned)))}>Add and update only</button>}
          <button type="button" className={pending.missing ? 'btn' : 'btn primary'} onClick={() => finish(pending.owned, pending.cones)}>
            {pending.missing ? `Replace (removes ${pending.missing})` : 'Replace'}
          </button>
          <button type="button" className="btn" onClick={() => setPending(null)}>Cancel</button>
        </div>
      )}
    </div>
  )
}
