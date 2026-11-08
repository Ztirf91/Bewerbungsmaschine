// Gemeinsamer Zustand der Bewerbungsmaschine im Hintergrund (CLAUDE.md Abschnitt 11).
// Seiten melden hierüber: „Die KI arbeitet gerade“ und „diese Knöpfe sollen an der Maschine erscheinen“.
// Ein React-Context ist ein „schwarzes Brett“ für die ganze App: Wer etwas aushängt, kann es überall lesen.

import { createContext, useContext, useEffect, useRef } from 'react'
import type { Kreativitaet } from '../types'

/** Die Stationen der Maschine, an denen ein Knopf liegen kann. */
export type Station = 'trichter' | 'scanner' | 'regler' | 'filter' | 'ausgabe'

export interface MaschinenKnopf {
  /** Beschriftung, z. B. „Anzeige einfügen“ */
  titel: string
  /** optionaler Wert, z. B. „3 · ausgewogen“ beim Regler */
  wert?: string
  onClick: () => void
}

export type Knoepfe = Partial<Record<Station, MaschinenKnopf>>

/** Das Drehrad „Mehr Ich“: aktuelle Stufe und was beim Drehen passiert. */
export interface Regler {
  wert: Kreativitaet
  onAendern: (wert: Kreativitaet) => void
}

export interface MaschinenZustand {
  arbeitet: boolean
  status?: string
  knoepfe: Knoepfe
  regler: Regler | null
  meldeArbeit: (quelle: string, aktiv: boolean, status?: string) => void
  setzeKnoepfe: (knoepfe: Knoepfe) => void
  setzeRegler: (regler: Regler | null) => void
}

export const MaschinenContext = createContext<MaschinenZustand>({
  arbeitet: false,
  knoepfe: {},
  regler: null,
  meldeArbeit: () => {},
  setzeKnoepfe: () => {},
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

/**
 * Legt Knöpfe an die Maschine, solange die Seite angezeigt wird.
 * Die Klick-Funktionen ändern sich bei jedem Rendern; deshalb merken wir sie in einer Ref und melden
 * nur neu, wenn sich Titel oder Werte ändern – sonst würde jede Eingabe die Maschine neu aufbauen.
 */
export function useMaschinenKnoepfe(knoepfe: Knoepfe) {
  const { setzeKnoepfe } = useMaschine()
  const aktuell = useRef(knoepfe)
  useEffect(() => {
    aktuell.current = knoepfe
  })

  const schluessel = Object.entries(knoepfe)
    .map(([station, k]) => `${station}:${k?.titel}:${k?.wert ?? ''}`)
    .join('|')

  useEffect(() => {
    const stabil: Knoepfe = {}
    for (const station of Object.keys(aktuell.current) as Station[]) {
      const k = aktuell.current[station]
      if (!k) continue
      stabil[station] = { titel: k.titel, wert: k.wert, onClick: () => aktuell.current[station]?.onClick() }
    }
    setzeKnoepfe(stabil)
    return () => setzeKnoepfe({})
  }, [schluessel, setzeKnoepfe])
}

/** Scrollt sanft zu einem Element und setzt den Fokus hinein (für Knöpfe wie „Anzeige einfügen“). */
export function springeZu(id: string) {
  const ziel = document.getElementById(id)
  if (!ziel) return
  ziel.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const fokus = ziel.matches('input, textarea, select, button') ? ziel : ziel.querySelector<HTMLElement>('input, textarea, select, button')
  fokus?.focus({ preventScroll: true })
}
