import type { Active, Announcements, Over } from '@dnd-kit/core'

/** How a tab names what is dragged and where it is, in the player's words. */
export interface DragNames { what: (active: Active) => string; where: (over: Over, active: Active) => string }

/** What screen readers say during a drag (dnd-kit's own texts read out internal ids). */
export const dragAnnouncements = ({ what, where }: DragNames): Announcements => ({
  onDragStart: ({ active }) => `Picked up ${what(active)}.`,
  onDragOver: ({ active, over }) => (over ? `${what(active)} is over ${where(over, active)}.` : `${what(active)} is not over a place to drop.`),
  onDragEnd: ({ active, over }) => (over ? `Dropped ${what(active)} on ${where(over, active)}.` : `Dropped ${what(active)}. Nothing changed.`),
  onDragCancel: ({ active }) => `Cancelled. ${what(active)} was not moved.`,
})
