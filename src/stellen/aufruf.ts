// Aufrufe an die Edge Function „stellen“: Jobsuche der Bundesagentur für Arbeit und zwei KI-Hilfen.

import { rufe, type CoachErgebnis } from '../coach/aufruf'

/** Woher ein Treffer stammt. Nur zur Bundesagentur gibt es den Volltext der Anzeige. */
export const QUELLEN = ['ba', 'adzuna', 'jooble', 'arbeitnow'] as const
export type Quelle = (typeof QUELLEN)[number]

/** ok = hat geantwortet, fehler = antwortet nicht, aus = nicht eingerichtet. */
export type QuellenStand = 'ok' | 'fehler' | 'aus'

export interface Treffer {
  refnr: string
  /** Gleiche Stelle, gleiche Kennung (Titel und Arbeitgeber ohne Zusätze). Daran erkennt die Seite Doppelte. */
  kennung: string
  quelle: Quelle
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
  /** Weitere Orte derselben Stelle, wenn sie an mehreren Standorten ausgeschrieben ist. */
  weitere_orte: string[]
  /** Gehaltsangabe aus der Anzeige, fertig formatiert. Leer, wenn keine genannt ist. */
  gehalt: string
  homeoffice: boolean
  quereinstieg: boolean
  /** Kurzer Auszug aus der Anzeige, falls die Quelle einen liefert. */
  kurz: string
  /** Link zur Anzeige beim Arbeitgeber, falls sie nicht bei der Bundesagentur selbst liegt. */
  extern: string
  /** Link zur Anzeige bei der Quelle. */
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
  /** true, wenn eine Quelle über die gelieferten hinaus weitere Stellen hat. */
  weitere: boolean
  quellen: Record<Quelle, QuellenStand>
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
  /** 1 bis 3 für die drei besten Treffer, sonst 0. */
  rang: number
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
    quelle: QUELLEN.includes(roh.quelle as Quelle) ? (roh.quelle as Quelle) : 'ba',
    // Ältere Fassung der Function ohne Kennung: Dann gilt die Referenznummer.
    kennung: text(roh.kennung, 500) || refnr,
    titel,
    weitere_orte: Array.isArray(roh.weitere_orte) ? roh.weitere_orte.map((ort) => text(ort, 120)).filter(Boolean).slice(0, 6) : [],
    gehalt: text(roh.gehalt, 80),
    homeoffice: roh.homeoffice === true,
    quereinstieg: roh.quereinstieg === true,
    kurz: text(roh.kurz, 600),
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
  const quellen = (typeof roh.quellen === 'object' && roh.quellen !== null ? roh.quellen : {}) as Record<string, unknown>
  const stand = (wert: unknown, standard: QuellenStand): QuellenStand =>
    wert === 'ok' || wert === 'fehler' || wert === 'aus' ? wert : standard
  return {
    treffer,
    gesamt: typeof roh.gesamt === 'number' ? roh.gesamt : treffer.length,
    weitere: roh.weitere === true,
    // Ältere Fassung der Function ohne Quellenangabe: Dann kam die Liste von der Bundesagentur.
    quellen: {
      ba: stand(quellen.ba, 'ok'),
      adzuna: stand(quellen.adzuna, 'aus'),
      jooble: stand(quellen.jooble, 'aus'),
      arbeitnow: stand(quellen.arbeitnow, 'aus'),
    },
  }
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
    const rang = Math.round(Number(e.rang))
    // Ein Platz geht nur an Treffer, die nicht „fern“ sind.
    return [{ refnr, naehe, rang: naehe !== 'fern' && rang >= 1 && rang <= 3 ? rang : 0, grund: text(e.grund, 300) }]
  })
  // Ältere Fassung der Function kennt keine Plätze: Dann bekommen die ersten drei „nah“-Treffer einen.
  const kenntRang = roh.some((eintrag) => typeof eintrag === 'object' && eintrag !== null && 'rang' in eintrag)
  if (!kenntRang) {
    liste.filter((eintrag) => eintrag.naehe === 'nah').slice(0, 3).forEach((eintrag, index) => {
      eintrag.rang = index + 1
    })
  }
  // Jeder Platz nur einmal: Vergibt die KI einen doppelt, behält ihn der erste.
  const vergeben = new Set<number>()
  for (const eintrag of liste) {
    if (eintrag.rang === 0) continue
    if (vergeben.has(eintrag.rang)) eintrag.rang = 0
    else vergeben.add(eintrag.rang)
  }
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
