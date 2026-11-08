import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { MaschinenContext, type Knoepfe, type Regler } from './maschine'

/** Hält den Maschinen-Zustand für die ganze App (siehe maschine.ts). */
export function MaschinenProvider({ children }: { children: ReactNode }) {
  // Mehrere Stellen können gleichzeitig „arbeiten“ melden (z. B. Seite und Editor) – daher je Quelle.
  const [arbeit, setArbeit] = useState<Record<string, string | true>>({})
  const [knoepfe, setKnoepfe] = useState<Knoepfe>({})
  const [regler, setRegler] = useState<Regler | null>(null)

  const meldeArbeit = useCallback((quelle: string, aktiv: boolean, status?: string) => {
    setArbeit((alt) => {
      if (!aktiv && !(quelle in alt)) return alt
      const neu = { ...alt }
      if (aktiv) neu[quelle] = status ?? true
      else delete neu[quelle]
      return neu
    })
  }, [])

  const wert = useMemo(() => {
    const eintraege = Object.values(arbeit)
    const status = eintraege.find((e): e is string => typeof e === 'string')
    return {
      arbeitet: eintraege.length > 0,
      status,
      knoepfe,
      regler,
      meldeArbeit,
      setzeKnoepfe: setKnoepfe,
      setzeRegler: setRegler,
    }
  }, [arbeit, knoepfe, regler, meldeArbeit])

  return <MaschinenContext.Provider value={wert}>{children}</MaschinenContext.Provider>
}
