import { useRef, useState } from 'react'
import { catalog as defaultCatalog } from '../data/catalog'
import type { Catalog } from '../data/types'
import { diffOwned, parseHoyolab } from '../import/hoyolab'
import type { OwnedMap } from '../plan/storage'

type Pending = { owned: OwnedMap; text: string }

export default function ImportBox({ owned, setOwned, catalog = defaultCatalog }:
  { owned: OwnedMap | null; setOwned: (o: OwnedMap) => void; catalog?: Catalog }) {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const handle = (text: string) => {
    setDone(null)
    const r = parseHoyolab(text, catalog)
    if (!r.ok) { setError(r.error); setPending(null); return }
    setError(null)
    const { added, removed } = diffOwned(owned ?? {}, r.owned)
    const unknown = r.unknownIds.length ? ` ${r.unknownIds.length} not recognised (newer than our data).` : ''
    setPending({ owned: r.owned, text: `Replace your owned list? +${added.length} added, −${removed.length} removed.${unknown}` })
  }
  const readFile = async (f: File | undefined) => { if (f) handle(await f.text()) }

  return (
    <div className="import">
      <div className="import-head">
        <b>Import from HoYoLAB</b>
        <span className="muted">Read in your browser only. Nothing is uploaded.</span>
      </div>
      <ol className="import-steps">
        <li>Open your <a href="https://act.hoyolab.com/app/community-game-records-sea/rpg/index.html#/hsr" target="_blank" rel="noreferrer">HSR Battle Chronicle</a> on HoYoLAB.</li>
        <li>Press <kbd>F12</kbd>, open the <b>Network</b> tab and type <code>avatar/info</code> in the filter.</li>
        <li>Refresh the page, then click the <code>avatar/info</code> request.</li>
        <li>Open <b>Response</b> and copy all of it (or right-click the request → Save as .json).</li>
        <li>Paste it below, or drop the .json file here.</li>
      </ol>
      <textarea
        aria-label="HoYoLAB response"
        className="import-drop"
        placeholder="Paste the avatar/info response here, or drop a .json file"
        value=""
        onChange={e => { if (e.target.value) handle(e.target.value) }}
        onPaste={e => { e.preventDefault(); handle(e.clipboardData.getData('text')) }}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); void readFile(e.dataTransfer.files?.[0]) }}
      />
      <div className="import-actions">
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Choose file</button>
        <input ref={fileRef} type="file" accept=".json,application/json,text/plain" hidden onChange={e => void readFile(e.target.files?.[0])} />
        {error && <span className="err" role="alert">{error}</span>}
        {done && <span className="ok">{done}</span>}
      </div>
      {pending && (
        <div className="confirm">
          <span>{pending.text}</span>
          <button type="button" className="btn primary" onClick={() => { setOwned(pending.owned); setPending(null); setDone('Imported.') }}>Replace</button>
          <button type="button" className="btn" onClick={() => setPending(null)}>Cancel</button>
        </div>
      )}
    </div>
  )
}
