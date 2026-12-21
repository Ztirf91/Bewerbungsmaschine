// Das Anschreiben übernimmt leicht die Gestaltung des Lebenslaufs: dessen Hauptfarbe und dessen Schrift.
// So wirken beide Blätter wie ein Satz. Der Aufbau des Briefs bleibt gleich.
// Bewusst ohne lib/lebenslauf.ts: Die Datei braucht brief.ts, sonst entstünde ein Kreis.

import { VORLAGEN } from './lebenslaufVorlagen'
import { LEBENSLAUF_VORLAGEN, type Profil } from '../types'

export interface BriefGestaltung {
  /** Hauptfarbe als #rrggbb: Name in der Fußzeile und die Linie darüber */
  akzent: string
  /** Schrift wie im Lebenslauf, z. B. „Calibri“ oder „Cambria“ */
  schrift: string
}

/** Ohne gesetzten Lebenslauf: das bisherige Dunkelblau in Calibri. */
const STANDARD: BriefGestaltung = { akzent: '#1f3864', schrift: 'Calibri' }

export function briefGestaltung(profil: Profil | null): BriefGestaltung {
  const roh = profil?.lebenslauf_json
  if (!roh || typeof roh !== 'object') return STANDARD
  const daten = roh as { vorlage?: unknown; farbe?: unknown }
  const vorlage = LEBENSLAUF_VORLAGEN.find((v) => v === daten.vorlage) ?? 'klassisch'
  const eigene = typeof daten.farbe === 'string' && /^#[0-9a-f]{6}$/i.test(daten.farbe) ? daten.farbe.toLowerCase() : null
  return { akzent: eigene ?? VORLAGEN[vorlage].akzent, schrift: VORLAGEN[vorlage].word.schrift }
}

/** Für die Blätter im Browser (Editor, Druckansicht): Farbe als Variable, Schrift mit Ausweichschriften. */
export function briefStil(gestaltung: BriefGestaltung): Record<string, string> {
  return {
    '--brief-akzent': gestaltung.akzent,
    fontFamily: gestaltung.schrift === 'Cambria' ? "Cambria, Georgia, 'Times New Roman', serif" : 'Calibri, Carlito, Arial, sans-serif',
  }
}
