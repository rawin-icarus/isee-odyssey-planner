import { coneIcon, lightCones } from '../data/lightcones'
import type { Cone } from '../plan/cones'

/** "Past Self in Mirror S1", or undefined for no light cone (or one newer than our data). */
export const coneLabel = (cone: Cone | undefined) => {
  const c = cone && lightCones.get(cone.id)
  return c ? `${c.name} S${cone.s}` : undefined
}

export const ConeImage = ({ cone }: { cone: Cone }) => (
  <><img src={coneIcon(cone.id)} alt="" draggable={false} loading="lazy" /><i>S{cone.s}</i></>
)
