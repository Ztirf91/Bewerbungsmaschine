// Hilfsfunktionen für Datumsangaben.
// Reine Datumswerte ('YYYY-MM-DD') zerlegen wir selbst, statt `new Date('2026-11-08')` zu nutzen:
// Das würde als Mitternacht UTC gelesen und könnte je nach Zeitzone einen Tag verrutschen.

/** Heutiges Datum in der Zeitzone des Browsers als 'YYYY-MM-DD'. */
export function heuteIso(): string {
  const jetzt = new Date()
  const monat = String(jetzt.getMonth() + 1).padStart(2, '0')
  const tag = String(jetzt.getDate()).padStart(2, '0')
  return `${jetzt.getFullYear()}-${monat}-${tag}`
}

/** 'YYYY-MM-DD' oder Zeitstempel → '08.11.2026'. Leere Werte → '–'. */
export function formatiereDatum(wert: string | null): string {
  if (!wert) return '–'
  if (/^\d{4}-\d{2}-\d{2}$/.test(wert)) {
    const [jahr, monat, tag] = wert.split('-')
    return `${tag}.${monat}.${jahr}`
  }
  return new Date(wert).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** true, wenn das Datum vor heute liegt. ISO-Datumstexte lassen sich direkt als Text vergleichen. */
export function istUeberfaellig(datum: string | null): boolean {
  return datum !== null && datum < heuteIso()
}
