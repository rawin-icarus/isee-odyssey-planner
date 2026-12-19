import type { Stage } from '../../data/types'
import { useEnemyCard } from '../EnemyCard'

export function StageGlyph({ type }: { type: Stage['type'] }) {
  if (type === 'boss') return <svg viewBox="0 0 20 20" aria-hidden><path d="M10 2 19 18H1z" /></svg>
  if (type === 'elite') return <svg viewBox="0 0 20 20" aria-hidden><path d="M10 1 19 10 10 19 1 10z" /></svg>
  return <svg viewBox="0 0 20 20" aria-hidden><circle cx="10" cy="10" r="8" /></svg>
}

function Node({ stage, played, unconfirmed, onGo }: { stage: Stage; played: boolean; unconfirmed?: boolean; onGo: (id: string) => void }) {
  const { anchor, card } = useEnemyCard(stage, unconfirmed)
  // Enemy picture in a rounded square: purple border = elite, red = boss. Same size for both.
  const pic = stage.enemy?.icon
  return (
    <>
    <button type="button" {...anchor} className={`node ${stage.type}${played ? '' : ' off'}${pic ? ' pic-sq' : ''}`} aria-label={`Go to stage ${stage.id}`}
      onClick={() => onGo(stage.id)}>
      <span className="shape">
        {pic ? <img className="foe-pic" src={`/enemies/${pic}`} alt="" /> : <StageGlyph type={stage.type} />}
        {stage.type === 'normal' && !pic && <img className="emblem" src="/icons/normal-wave.png" alt="" />}
      </span>
      <span className="lab">{stage.id}</span>
    </button>
    {card}
    </>
  )
}

/** Route in order; stages sharing a routeGroup are drawn stacked as a fork. */
export default function RouteMap({ stages, played, unconfirmed, onGo }: { stages: Stage[]; played: Set<string>; unconfirmed?: boolean; onGo: (id: string) => void }) {
  const items: (Stage | Stage[])[] = []
  for (const s of stages) {
    const last = items[items.length - 1]
    if (s.routeGroup && Array.isArray(last) && last[0].routeGroup === s.routeGroup) last.push(s)
    else items.push(s.routeGroup ? [s] : s)
  }
  return (
    <nav className="map card" aria-label="Route map">
      {items.map((it, i) => (
        <div key={i} className="map-step">
          {i > 0 && <span className="link" aria-hidden />}
          {Array.isArray(it)
            ? <div className="fork">{it.map(s => <Node key={s.id} stage={s} played={played.has(s.id)} unconfirmed={unconfirmed} onGo={onGo} />)}</div>
            : <Node stage={it} played={played.has(it.id)} unconfirmed={unconfirmed} onGo={onGo} />}
        </div>
      ))}
    </nav>
  )
}
