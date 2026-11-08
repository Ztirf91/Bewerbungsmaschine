// Gemeinsame Grundlage für Word und PDF: Aus Bewerbung + Profil wird ein „Brief“ mit allen Textteilen.
// So stehen in beiden Formaten garantiert dieselben Inhalte.

import type { Bewerbung, Profil } from '../types'

export interface Brief {
  datum: string
  betreff: string
  anrede: string
  absaetze: string[]
  schlusssatz: string
  grussformel: string
  name: string
  /** Fußzeile: Name (fett, blau) und darunter eine Kontaktzeile */
  fussName: string
  fussKontakt: string
}

/** Heutiges Datum im Briefformat: „8. November 2026“ */
export function briefDatum(datum = new Date()): string {
  return datum.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** Baut den Brief. Persönliche Daten kommen immer aus dem Profil der angemeldeten Person. */
export function baueBrief(bewerbung: Bewerbung, profil: Profil | null): Brief {
  const t = bewerbung.anschreiben_json
  const name = profil?.vollname?.trim() || t?.absender_name?.trim() || ''
  const adresse = [profil?.strasse, profil?.plz_ort].map((x) => x?.trim()).filter(Boolean).join(', ')
  const kontakt = [adresse, profil?.telefon?.trim(), profil?.kontakt_email?.trim()].filter(Boolean).join('  ·  ')

  return {
    datum: briefDatum(),
    betreff: t?.betreff ?? bewerbung.betreff ?? '',
    anrede: t?.anrede ?? '',
    absaetze: (t?.haupttext ?? '').split(/\n\s*\n/).map((a) => a.trim()).filter(Boolean),
    schlusssatz: t?.schlusssatz ?? '',
    grussformel: t?.grussformel || 'Mit freundlichen Grüßen',
    name: t?.absender_name?.trim() || name,
    fussName: name,
    fussKontakt: kontakt,
  }
}

/** „Anschreiben_Uni_Jena_Projektkoordinator.docx“ – ohne Umlaute und Sonderzeichen, damit jedes System den Namen verträgt. */
export function dateiname(firma: string, stelle: string, endung: 'docx' | 'pdf'): string {
  const sauber = (s: string) =>
    s
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
      .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40)
  return `Anschreiben_${sauber(firma) || 'Firma'}_${sauber(stelle) || 'Stelle'}.${endung}`
}
