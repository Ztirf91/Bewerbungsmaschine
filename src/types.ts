// Typen für Datenbank-Tabellen und API-Antworten.
// Sie beschreiben die Form der Daten, damit TypeScript Tippfehler bei Spaltennamen sofort meldet.

/** Eine Zeile der Tabelle `profile` (genau eine pro Nutzer). */
export interface Profil {
  user_id: string
  vollname: string | null
  strasse: string | null
  plz_ort: string | null
  telefon: string | null
  kontakt_email: string | null
  cv_text: string | null
  zusatz: string | null
  aktualisiert_am: string | null
}

/** Die Felder, die der Nutzer auf der Profilseite selbst bearbeitet. */
export type ProfilEingabe = Omit<Profil, 'user_id' | 'aktualisiert_am'>

// ---------- Bewerbungen ----------

/** Alle erlaubten Status-Werte (gleiche Liste wie der CHECK in der Datenbank). */
export const STATUS_WERTE = ['Entwurf', 'Beworben', 'Interview', 'Absage', 'Zusage', 'Zurückgezogen'] as const
export type BewerbungStatus = (typeof STATUS_WERTE)[number]

export const KANAL_WERTE = ['Portal', 'E-Mail', 'Initiativ', 'Empfehlung'] as const
export type Kanal = (typeof KANAL_WERTE)[number]

/** Eine Zeile der Tabelle `bewerbungen` (ohne die Altlast nutzer_email). */
export interface Bewerbung {
  id: string
  user_id: string
  erstellt_am: string
  aktualisiert_am: string
  firma: string
  stelle: string
  ort: string | null
  job_url: string | null
  job_text: string | null
  /** Datum als 'YYYY-MM-DD' */
  bewerbungsfrist: string | null
  status: BewerbungStatus
  beworben_am: string | null
  naechster_schritt: string | null
  naechster_schritt_am: string | null
  kanal: Kanal | null
  interview_termin: string | null
  notizen: string | null
  betreff: string | null
  anschreiben: string | null
  anschreiben_json: Record<string, string> | null
  profiltyp: string | null
  kreativitaet: string | null
  eckdaten: Record<string, unknown> | null
  passungsplan: Record<string, unknown> | null
}

/** Die Spalten, die der Tracker braucht. Lange Texte (Anzeige, Anschreiben) laden wir dort nicht. */
export type BewerbungKurz = Pick<
  Bewerbung,
  | 'id'
  | 'erstellt_am'
  | 'firma'
  | 'stelle'
  | 'ort'
  | 'bewerbungsfrist'
  | 'status'
  | 'beworben_am'
  | 'naechster_schritt'
  | 'naechster_schritt_am'
>

/** Eine Zeile der Tabelle `bewerbungen_verlauf` (nur lesen, wird per Trigger geschrieben). */
export interface VerlaufEintrag {
  id: number
  bewerbung_id: string
  user_id: string
  geaendert_am: string
  status_alt: BewerbungStatus | null
  status_neu: BewerbungStatus
}
