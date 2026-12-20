// Aufrufe an die Edge Function „stellen“: Jobsuche der Bundesagentur für Arbeit und zwei KI-Hilfen.

import { rufe, type CoachErgebnis } from '../coach/aufruf'

export interface Treffer {
  refnr: string
  titel: string
  beruf: string
  arbeitgeber: string
  ort: string
  plz: string
  /** Kilometer vom gesuchten Ort, falls die Jobsuche sie liefert. */
  entfernung: number | null
  /** Datum als 'YYYY-MM-DD' */
  veroeffentlicht: string
  eintritt: string
  /** Link zur Anzeige beim Arbeitgeber, falls sie nicht bei der Bundesagentur selbst liegt. */
  extern: string
  /** Link zur Anzeige in der Jobsuche der Bundesagentur. */
  url: string
}

export interface SucheAnfrage {
  was: string
  wo: string
  umkreis: number
  /** Nur Anzeigen der letzten so vielen Tage. 0 = alle. */
  tage: number
  seite?: number
}

export interface SucheErfolg {
  treffer: Treffer[]
  gesamt: number
}

export interface Anzeige {
  refnr: string
  titel: string
  arbeitgeber: string
  /** Leer, wenn der Text nur auf der Seite des Arbeitgebers steht. */
  beschreibung: string
  extern: string
  url: string
}

export const NAEHE_WERTE = ['nah', 'mittel', 'fern'] as const
export type Naehe = (typeof NAEHE_WERTE)[number]

export interface Einordnung {
  refnr: string
  naehe: Naehe
  grund: string
}

function text(wert: unknown, max: number): string {
  return typeof wert === 'string' ? wert.trim().slice(0, max) : ''
}

function alsTreffer(wert: unknown): Treffer | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const refnr = text(roh.refnr, 80)
  const titel = text(roh.titel, 300)
  const url = text(roh.url, 500)
  if (!refnr || !titel || !url.startsWith('https://')) return null
  const extern = text(roh.extern, 500)
  return {
    refnr,
    titel,
    beruf: text(roh.beruf, 200),
    arbeitgeber: text(roh.arbeitgeber, 200),
    ort: text(roh.ort, 120),
    plz: text(roh.plz, 10),
    entfernung: typeof roh.entfernung === 'number' ? roh.entfernung : null,
    veroeffentlicht: text(roh.veroeffentlicht, 20),
    eintritt: text(roh.eintritt, 20),
    extern: /^https?:\/\//i.test(extern) ? extern : '',
    url,
  }
}

function pruefeSuche(wert: unknown): SucheErfolg | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  if (!Array.isArray(roh.treffer)) return null
  const treffer = roh.treffer.map(alsTreffer).filter((eintrag): eintrag is Treffer => eintrag !== null)
  return { treffer, gesamt: typeof roh.gesamt === 'number' ? roh.gesamt : treffer.length }
}

function pruefeAnzeige(wert: unknown): Anzeige | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const refnr = text(roh.refnr, 80)
  const url = text(roh.url, 500)
  if (!refnr || !url.startsWith('https://')) return null
  const extern = text(roh.extern, 500)
  return {
    refnr,
    titel: text(roh.titel, 300),
    arbeitgeber: text(roh.arbeitgeber, 200),
    beschreibung: text(roh.beschreibung, 30_000),
    extern: /^https?:\/\//i.test(extern) ? extern : '',
    url,
  }
}

function pruefeBegriffe(wert: unknown): string[] | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = (wert as Record<string, unknown>).begriffe
  if (!Array.isArray(roh)) return null
  const begriffe = roh.map((eintrag) => text(eintrag, 60)).filter(Boolean)
  return begriffe.length > 0 ? begriffe.slice(0, 6) : null
}

function pruefeEinordnung(wert: unknown): Einordnung[] | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = (wert as Record<string, unknown>).einordnung
  if (!Array.isArray(roh)) return null
  const liste = roh.flatMap((eintrag) => {
    const e = (typeof eintrag === 'object' && eintrag !== null ? eintrag : {}) as Record<string, unknown>
    const refnr = text(e.refnr, 80)
    const naehe = text(e.naehe, 10) as Naehe
    if (!refnr || !NAEHE_WERTE.includes(naehe)) return []
    return [{ refnr, naehe, grund: text(e.grund, 300) }]
  })
  return liste.length > 0 ? liste : null
}

const VERTRAG = 'supabase/functions/stellen/index.ts'

export function sucheStellen(anfrage: SucheAnfrage): Promise<CoachErgebnis<SucheErfolg>> {
  return rufe(
    {
      pfad: 'stellen/suche',
      vertrag: VERTRAG,
      bleibt: 'Deine Suchbegriffe und Orte bleiben gespeichert.',
      formFehlt: 'Die Jobsuche hat geantwortet, aber nicht in der erwarteten Form.',
      pruefe: pruefeSuche,
    },
    anfrage,
  )
}

export function ladeAnzeige(refnr: string): Promise<CoachErgebnis<Anzeige>> {
  return rufe(
    {
      pfad: 'stellen/details',
      vertrag: VERTRAG,
      bleibt: 'Die Trefferliste bleibt stehen.',
      formFehlt: 'Die Jobsuche hat geantwortet, aber ohne Anzeige.',
      pruefe: pruefeAnzeige,
    },
    { refnr },
  )
}

export function schlageBegriffeVor(anfrage: {
  idee: { titel: string; a_satz: string; stern_satz: string }
  bisherige: string[]
}): Promise<CoachErgebnis<string[]>> {
  return rufe(
    {
      pfad: 'stellen/begriffe',
      vertrag: VERTRAG,
      bleibt: 'Deine Suchbegriffe bleiben, wie sie sind.',
      formFehlt: 'Die KI hat geantwortet, aber ohne Suchbegriffe.',
      pruefe: pruefeBegriffe,
    },
    anfrage,
  )
}

export function ordneTrefferEin(anfrage: {
  pfad: { titel: string; a_satz: string; stern_satz: string }
  staerken: string[]
  grenzen: string[]
  treffer: Pick<Treffer, 'refnr' | 'titel' | 'beruf' | 'arbeitgeber' | 'ort'>[]
}): Promise<CoachErgebnis<Einordnung[]>> {
  return rufe(
    {
      pfad: 'stellen/einordnen',
      vertrag: VERTRAG,
      bleibt: 'Die Trefferliste bleibt stehen.',
      formFehlt: 'Die KI hat geantwortet, aber ohne Einordnung.',
      pruefe: pruefeEinordnung,
    },
    anfrage,
  )
}
