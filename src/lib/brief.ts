// Gemeinsame Grundlage für Word und PDF: Aus Bewerbung + Profil wird ein „Brief“ mit allen Textteilen.
// So stehen in beiden Formaten garantiert dieselben Inhalte.

import type { Bewerbung, Profil } from '../types'
import { briefGestaltung, type BriefGestaltung } from './briefGestaltung'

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
  /** Farbe und Schrift, übernommen vom Lebenslauf */
  gestaltung: BriefGestaltung
}

/** Heutiges Datum im Briefformat: „8. November 2026“ */
export function briefDatum(datum = new Date()): string {
  return datum.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** Fußzeile des Briefs aus dem Profil: Name und darunter Adresse, Telefon, E-Mail in einer Zeile. */
export function briefFuss(profil: Profil | null, ersatzName = ''): { fussName: string; fussKontakt: string } {
  const adresse = [profil?.strasse, profil?.plz_ort].map((x) => x?.trim()).filter(Boolean).join(', ')
  return {
    fussName: profil?.vollname?.trim() || ersatzName.trim(),
    fussKontakt: [adresse, profil?.telefon?.trim(), profil?.kontakt_email?.trim()].filter(Boolean).join('  ·  '),
  }
}

/** Baut den Brief. Persönliche Daten kommen immer aus dem Profil der angemeldeten Person. */
export function baueBrief(bewerbung: Bewerbung, profil: Profil | null): Brief {
  const t = bewerbung.anschreiben_json
  const fuss = briefFuss(profil, t?.absender_name ?? '')

  return {
    datum: briefDatum(),
    betreff: t?.betreff ?? bewerbung.betreff ?? '',
    anrede: t?.anrede ?? '',
    absaetze: (t?.haupttext ?? '').split(/\n\s*\n/).map((a) => a.trim()).filter(Boolean),
    schlusssatz: t?.schlusssatz ?? '',
    grussformel: t?.grussformel || 'Mit freundlichen Grüßen',
    name: t?.absender_name?.trim() || fuss.fussName,
    ...fuss,
    gestaltung: briefGestaltung(profil),
  }
}

function dateiStamm(text: string): string {
  return text
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/Ä/g, 'Ae')
    .replace(/Ö/g, 'Oe')
    .replace(/Ü/g, 'Ue')
    .replace(/ß/g, 'ss')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
}

/** Datum im Dateinamen: 12.12.2026, dasselbe Datum wie im Brief. */
export function dateiDatum(datum = new Date()): string {
  const zwei = (n: number) => String(n).padStart(2, '0')
  return `${zwei(datum.getDate())}.${zwei(datum.getMonth() + 1)}.${datum.getFullYear()}`
}

/** „anschreiben_Firma_12.12.2026.pdf“ oder „lebenslauf_Firma_12.12.2026.pdf“. */
export function dateiname(art: 'anschreiben' | 'lebenslauf', bezeichnung: string, endung: 'docx' | 'pdf'): string {
  return `${art}_${dateiStamm(bezeichnung) || 'ohne_Angabe'}_${dateiDatum()}.${endung}`
}
