import { expect, test } from 'vitest'
import { fitBoxHeight } from './fit'

test('the box shrinks by however much the page overflows the window', () => {
  // A banner pushed the page 61px past the window: take it out of the box.
  expect(fitBoxHeight({ boxHeight: 400, contentHeight: 900, pageOverflow: 61 })).toBe(339)
})
test('the box grows back when there is room, but never past its content', () => {
  expect(fitBoxHeight({ boxHeight: 339, contentHeight: 900, pageOverflow: -54 })).toBe(393)
  expect(fitBoxHeight({ boxHeight: 300, contentHeight: 320, pageOverflow: -200 })).toBe(320)
})
test('when the box cannot fit at a useful height, it stops scrolling on its own (null) so only the page scrolls', () => {
  // Never two scrollbars: a short window gets one long page instead of a page plus a box.
  expect(fitBoxHeight({ boxHeight: 300, contentHeight: 900, pageOverflow: 500 })).toBeNull()
  expect(fitBoxHeight({ boxHeight: 300, contentHeight: 900, pageOverflow: 50, min: 200 })).toBe(250)
  expect(fitBoxHeight({ boxHeight: 300, contentHeight: 900, pageOverflow: 150, min: 200 })).toBeNull()
})
test('a page that fits exactly keeps the box as it is', () => {
  expect(fitBoxHeight({ boxHeight: 412, contentHeight: 900, pageOverflow: 0 })).toBe(412)
})
