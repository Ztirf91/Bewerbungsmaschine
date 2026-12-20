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

/** Das Datum in so vielen Tagen, in der Zeitzone des Browsers als 'YYYY-MM-DD'. */
export function datumInTagen(tage: number): string {
  const d = new Date()
  d.setDate(d.getDate() + tage)
  const monat = String(d.getMonth() + 1).padStart(2, '0')
  const tag = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${monat}-${tag}`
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

/** Zeitstempel → Wert für <input type="datetime-local"> ('YYYY-MM-DDTHH:mm', in Ortszeit). */
export function zuDatumZeitEingabe(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const z = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`
}

/** Wert aus <input type="datetime-local"> → Zeitstempel für die Datenbank (oder null). */
export function ausDatumZeitEingabe(wert: string): string | null {
  return wert ? new Date(wert).toISOString() : null
}

/** Zeitstempel → '08.11.2026, 14:30' */
export function formatiereDatumZeit(iso: string | null): string {
  if (!iso) return '–'
  return new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}
