// Was der Tracker aus den Bewerbungen ableitet: Kennzahlen und die Liste „Jetzt dran“.
// Alles wird aus den gespeicherten Daten gerechnet, ohne KI.

import { heuteIso } from '../lib/datum'
import type { BewerbungKurz, BewerbungStatus } from '../types'

export const AKTIV: readonly BewerbungStatus[] = ['Entwurf', 'Beworben', 'Interview']
const ABGESCHICKT: readonly BewerbungStatus[] = ['Beworben', 'Interview', 'Absage', 'Zusage']
const ANTWORT: readonly BewerbungStatus[] = ['Interview', 'Absage', 'Zusage']

/** Nach so vielen Tagen ohne Antwort lohnt eine Nachfrage. */
export const NACHFASSEN_NACH_TAGEN = 14
const ENTWURF_ALT_TAGE = 5

/** Ganze Tage von einem Datum bis heute. Positiv = liegt zurück, negativ = kommt noch. */
export function tageSeit(datum: string | null): number | null {
  if (!datum) return null
  // Lokale Kalendertage vergleichen. Die Uhrzeit und die Sommerzeit dürfen das Datum nicht verschieben.
  const zeit = new Date(datum.length === 10 ? `${datum}T00:00:00` : datum)
  if (Number.isNaN(zeit.getTime())) return null
  const tag = Date.UTC(zeit.getFullYear(), zeit.getMonth(), zeit.getDate())
  return (Date.parse(heuteIso()) - tag) / 86_400_000
}

export interface Kennzahlen {
  aktiv: number
  abgeschickt: number
  /** Abgeschickte Bewerbungen, auf die eine Reaktion kam: Einladung, Absage oder Zusage. */
  antworten: number
  gespraeche: number
  zusagen: number
}

export function kennzahlen(liste: BewerbungKurz[]): Kennzahlen {
  return {
    aktiv: liste.filter((b) => AKTIV.includes(b.status)).length,
    abgeschickt: liste.filter((b) => ABGESCHICKT.includes(b.status)).length,
    antworten: liste.filter((b) => ANTWORT.includes(b.status)).length,
    gespraeche: liste.filter((b) => b.status === 'Interview' || b.status === 'Zusage' || Boolean(b.interview_termin)).length,
    zusagen: liste.filter((b) => b.status === 'Zusage').length,
  }
}

export type AufgabenArt = 'gespraech' | 'schritt' | 'frist' | 'nachfassen' | 'entwurf' | 'nachbereiten'

export interface Aufgabe {
  bewerbung: BewerbungKurz
  art: AufgabenArt
  text: string
  /** Kleiner ist dringender. */
  rang: number
}

function inTagen(tage: number): string {
  if (tage === 0) return 'heute'
  if (tage === 1) return 'morgen'
  return `in ${tage} Tagen`
}

function vorTagen(tage: number): string {
  if (tage === 0) return 'heute'
  if (tage === 1) return 'gestern'
  return `vor ${tage} Tagen`
}

/**
 * Was jetzt Aufmerksamkeit braucht, das Dringendste zuerst. Je Bewerbung höchstens eine Aufgabe.
 * Abgeschlossene Bewerbungen (Absage, Zusage, zurückgezogen) tauchen nicht auf.
 */
export function aufgaben(liste: BewerbungKurz[]): Aufgabe[] {
  const ergebnis: Aufgabe[] = []
  for (const b of liste) {
    if (!AKTIV.includes(b.status)) continue
    const bisTermin = tageSeit(b.interview_termin)
    const bisSchritt = tageSeit(b.naechster_schritt_am)
    const bisFrist = tageSeit(b.bewerbungsfrist)
    const seitBeworben = tageSeit(b.beworben_am)
    const seitAngelegt = tageSeit(b.erstellt_am)

    if (bisTermin !== null && bisTermin <= 0 && bisTermin >= -14) {
      ergebnis.push({ bewerbung: b, art: 'gespraech', text: `Gespräch ${inTagen(-bisTermin)}. Vorbereitet?`, rang: -bisTermin })
    } else if (bisSchritt !== null && bisSchritt >= -3) {
      const wann = bisSchritt > 0 ? `überfällig seit ${bisSchritt === 1 ? 'gestern' : `${bisSchritt} Tagen`}` : inTagen(-bisSchritt)
      ergebnis.push({ bewerbung: b, art: 'schritt', text: `${b.naechster_schritt || 'Nächster Schritt'}: ${wann}`, rang: bisSchritt > 0 ? 1 : 4 - bisSchritt })
    } else if (b.status === 'Entwurf' && bisFrist !== null && bisFrist >= -7) {
      const wann = bisFrist > 0 ? 'Frist abgelaufen. Trotzdem schicken oder verwerfen?' : `Bewerbungsfrist ${inTagen(-bisFrist)}. Noch nicht abgeschickt.`
      ergebnis.push({ bewerbung: b, art: 'frist', text: wann, rang: bisFrist > 0 ? 3 : 2 - bisFrist })
    } else if (b.status === 'Interview' && bisTermin !== null && bisTermin > 0 && bisTermin <= 21) {
      ergebnis.push({ bewerbung: b, art: 'nachbereiten', text: `Gespräch war ${vorTagen(bisTermin)}. Wie lief es, wie geht es weiter?`, rang: 6 })
    } else if (b.status === 'Beworben' && seitBeworben !== null && seitBeworben >= NACHFASSEN_NACH_TAGEN && !b.naechster_schritt_am) {
      ergebnis.push({ bewerbung: b, art: 'nachfassen', text: `Seit ${seitBeworben} Tagen keine Antwort. Nachfassen?`, rang: 8 })
    } else if (b.status === 'Entwurf' && seitAngelegt !== null && seitAngelegt >= ENTWURF_ALT_TAGE && bisFrist === null) {
      ergebnis.push({ bewerbung: b, art: 'entwurf', text: `Entwurf liegt seit ${seitAngelegt} Tagen. Abschicken oder verwerfen?`, rang: 10 })
    }
  }
  return ergebnis.sort((a, b) => a.rang - b.rang)
}

/** Eine Zeile wie „beworben vor 12 Tagen“ für die Liste. */
export function standText(b: BewerbungKurz): string {
  if (b.status === 'Entwurf') {
    const tage = tageSeit(b.erstellt_am)
    return tage === null ? 'Entwurf' : `Entwurf, angelegt ${vorTagen(tage)}`
  }
  const tage = tageSeit(b.beworben_am)
  return tage === null ? '' : `beworben ${vorTagen(tage)}`
}
