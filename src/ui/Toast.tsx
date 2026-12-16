import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type ToastFn = (msg: string) => void
const ToastCtx = createContext<ToastFn>(() => {})
export const useToast = () => useContext(ToastCtx)

interface Item { id: number; msg: string }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const next = useRef(1)
  const toast = useCallback<ToastFn>(msg => {
    const id = next.current++
    setItems(list => [...list.filter(i => i.msg !== msg), { id, msg }].slice(-3))
    setTimeout(() => setItems(list => list.filter(i => i.id !== id)), 3200)
  }, [])
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map(i => <div key={i.id} className="toast">{i.msg}</div>)}
      </div>
    </ToastCtx.Provider>
  )
}
