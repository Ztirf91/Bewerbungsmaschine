// Gemeinsamer Zustand der Bewerbungsmaschine im Hintergrund (CLAUDE.md Abschnitt 11).
// Seiten melden hierüber: „Die KI arbeitet gerade“ und „das Drehrad steuert diese Kreativitäts-Auswahl“.
// Ein React-Context ist ein „schwarzes Brett“ für die ganze App: Wer etwas aushängt, kann es überall lesen.

import { createContext, useContext, useEffect, useRef } from 'react'
import type { Kreativitaet } from '../types'

/** Das Drehrad „Mehr Ich“: aktuelle Stufe und was beim Drehen passiert. */
export interface Regler {
  wert: Kreativitaet
  onAendern: (wert: Kreativitaet) => void
}

export interface MaschinenZustand {
  arbeitet: boolean
  status?: string
  regler: Regler | null
  meldeArbeit: (quelle: string, aktiv: boolean, status?: string) => void
  setzeRegler: (regler: Regler | null) => void
}

export const MaschinenContext = createContext<MaschinenZustand>({
  arbeitet: false,
  regler: null,
  meldeArbeit: () => {},
  setzeRegler: () => {},
})

/** Verbindet das Drehrad an der Maschine mit einer Kreativitäts-Auswahl der Seite. */
export function useMaschinenRegler(wert: Kreativitaet, onAendern: (wert: Kreativitaet) => void) {
  const { setzeRegler } = useMaschine()
  const aendern = useRef(onAendern)
  useEffect(() => {
    aendern.current = onAendern
  })
  useEffect(() => {
    setzeRegler({ wert, onAendern: (w) => aendern.current(w) })
  }, [wert, setzeRegler])
  useEffect(() => () => setzeRegler(null), [setzeRegler])
}

export function useMaschine() {
  return useContext(MaschinenContext)
}

/** Meldet, solange `aktiv` true ist: „Die KI arbeitet“ – dann läuft das Video, der Status steht unter der Maschine. */
export function useMaschinenArbeit(quelle: string, aktiv: boolean, status?: string) {
  const { meldeArbeit } = useMaschine()
  useEffect(() => {
    meldeArbeit(quelle, aktiv, status)
    return () => meldeArbeit(quelle, false)
  }, [meldeArbeit, quelle, aktiv, status])
}
