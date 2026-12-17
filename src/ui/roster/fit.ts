/**
 * Height for the stacked-view character box so the whole page fits the window.
 * `pageOverflow` is how far the page runs past the window (negative when there is spare room);
 * the box absorbs it, up to the height of its own content.
 * Returns null when that would leave the box shorter than `min`: then the box should not scroll
 * on its own and the page scrolls instead, so there is never a scrolling box inside a scrolling page.
 */
export function fitBoxHeight({ boxHeight, contentHeight, pageOverflow, min = 280 }: {
  boxHeight: number; contentHeight: number; pageOverflow: number; min?: number
}): number | null {
  const h = Math.floor(Math.min(contentHeight, boxHeight - pageOverflow))
  return h < min ? null : h
}
