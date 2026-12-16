import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  // Worker tests run in Node, which has no DOM, storage or history.
  if (typeof document === 'undefined') return
  cleanup()
  localStorage.clear()
  history.replaceState(null, '', '/')
})
