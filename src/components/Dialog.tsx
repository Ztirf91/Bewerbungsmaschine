import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Dialog({ titel, children, schliessen, dunkel = false }: {
  titel: string
  children: ReactNode
  schliessen: () => void
  dunkel?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = ref.current!
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={titel} className={dunkel ? 'fenster dunkel' : 'fenster'}
      onCancel={schliessen} onClick={(event) => {
        if (event.target === event.currentTarget) schliessen()
      }}>
      <div>
        <header>
          <h2>{titel}</h2>
          <button type="button" onClick={schliessen} aria-label="Schließen"><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
