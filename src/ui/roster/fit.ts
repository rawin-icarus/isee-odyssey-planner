/**
 * Height for the stacked-view character box so the whole page fits the window.
 * `pageOverflow` is how far the page runs past the window (negative when there is spare room);
 * the box absorbs it, staying between `min` and the height of its own content.
 */
export function fitBoxHeight({ boxHeight, contentHeight, pageOverflow, min = 280 }: {
  boxHeight: number; contentHeight: number; pageOverflow: number; min?: number
}): number {
  return Math.floor(Math.max(min, Math.min(contentHeight, boxHeight - pageOverflow)))
}
