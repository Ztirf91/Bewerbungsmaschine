// Gemerkte und ausgeblendete Treffer. Sie liegen nur in diesem Browser, je Person getrennt.
// Gemerkte Treffer werden vollständig abgelegt, damit sie auch ohne neue Suche sichtbar bleiben.

import type { Treffer } from './aufruf'

export interface Merkliste {
  gemerkt: Treffer[]
  /** Kennungen (refnr) der Treffer, die die Person nicht mehr sehen will. */
  weg: string[]
}

const GEMERKT_MAX = 60
const WEG_MAX = 500
const schluessel = (userId: string) => `stellensuche-merkliste:${userId}`

export function leereMerkliste(): Merkliste {
  return { gemerkt: [], weg: [] }
}

export function ladeMerkliste(userId: string): Merkliste {
  try {
    const roh: unknown = JSON.parse(localStorage.getItem(schluessel(userId)) ?? 'null')
    if (typeof roh !== 'object' || roh === null) return leereMerkliste()
    const daten = roh as { gemerkt?: unknown; weg?: unknown }
    return {
      // Ältere Einträge kennen die neueren Felder noch nicht. Sie bekommen leere Werte.
      gemerkt: Array.isArray(daten.gemerkt)
        ? (daten.gemerkt.filter((eintrag) => typeof eintrag?.refnr === 'string' && typeof eintrag?.titel === 'string') as Treffer[]).map(
            (eintrag) => ({
              ...eintrag,
              kennung: eintrag.kennung || eintrag.refnr,
              weitere_orte: Array.isArray(eintrag.weitere_orte) ? eintrag.weitere_orte : [],
              gehalt: eintrag.gehalt ?? '',
              homeoffice: eintrag.homeoffice === true,
              quereinstieg: eintrag.quereinstieg === true,
              kurz: eintrag.kurz ?? '',
            }),
          )
        : [],
      weg: Array.isArray(daten.weg) ? daten.weg.filter((eintrag): eintrag is string => typeof eintrag === 'string') : [],
    }
  } catch {
    return leereMerkliste()
  }
}

export function speichereMerkliste(userId: string, liste: Merkliste) {
  try {
    localStorage.setItem(
      schluessel(userId),
      JSON.stringify({ gemerkt: liste.gemerkt.slice(0, GEMERKT_MAX), weg: liste.weg.slice(-WEG_MAX) }),
    )
  } catch {
    // Ohne Speicher (privates Fenster) gilt die Merkliste nur bis zum Neuladen.
  }
}
