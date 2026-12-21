import { useRef } from 'react'
import { useToast } from './Toast'

/** Touch has no hover: holding a finger on something shows its text as a toast. */
export function useLongPress() {
  const toast = useToast()
  const timer = useRef<number | undefined>(undefined)
  return {
    start: (e: React.PointerEvent, text: string) => {
      if (e.pointerType === 'touch') timer.current = window.setTimeout(() => toast(text), 500)
    },
    end: () => window.clearTimeout(timer.current),
  }
}
