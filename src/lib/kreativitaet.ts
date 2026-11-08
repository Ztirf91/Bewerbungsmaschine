import type { Kreativitaet } from '../types'

/** Die fünf Stufen für den „Mehr Ich“-Regler bzw. die Kreativitätsauswahl. */
export const STUFEN: { wert: Kreativitaet; name: string; beschreibung: string }[] = [
  { wert: 1, name: 'nüchtern', beschreibung: 'klassisch, zurückhaltend, direkt zur Sache' },
  { wert: 2, name: 'sachlich', beschreibung: 'knapp, mit konkretem Beleg im ersten Satz' },
  { wert: 3, name: 'ausgewogen', beschreibung: 'sachlich mit erkennbarer eigener Stimme' },
  { wert: 4, name: 'persönlich', beschreibung: 'Einstieg über eigene Erfahrung, mehr Motivation' },
  { wert: 5, name: 'mutig', beschreibung: 'starke These am Anfang, freier Aufbau' },
]

export function stufenName(wert: Kreativitaet): string {
  return STUFEN.find((s) => s.wert === wert)?.name ?? ''
}

/** Nächste Stufe für den Regler an der Maschine: 1 → 2 → … → 5 → 1 */
export function naechsteStufe(wert: Kreativitaet): Kreativitaet {
  return (wert === 5 ? 1 : wert + 1) as Kreativitaet
}
