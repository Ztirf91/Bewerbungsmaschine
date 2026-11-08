import type { ReactNode } from 'react'

export const eingabeKlassen =
  'w-full rounded-md border border-gray-300 bg-white px-3 py-2 focus:border-blue-900 focus:outline-none'

interface EingabefeldProps {
  label: string
  hinweis?: ReactNode
  children: ReactNode
}

/** Beschriftung + Eingabe + optionaler Hinweis darunter. Hält Formulare einheitlich. */
export function Eingabefeld({ label, hinweis, children }: EingabefeldProps) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hinweis && <span className="mt-1 block text-xs text-gray-500">{hinweis}</span>}
    </label>
  )
}
