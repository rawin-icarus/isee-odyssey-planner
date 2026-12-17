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
test('the box never gets shorter than the minimum', () => {
  expect(fitBoxHeight({ boxHeight: 300, contentHeight: 900, pageOverflow: 500 })).toBe(280)
  expect(fitBoxHeight({ boxHeight: 300, contentHeight: 900, pageOverflow: 500, min: 200 })).toBe(200)
})
test('a page that fits exactly keeps the box as it is', () => {
  expect(fitBoxHeight({ boxHeight: 412, contentHeight: 900, pageOverflow: 0 })).toBe(412)
})
