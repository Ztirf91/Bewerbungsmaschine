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
  anschreiben_json: AnschreibenTeile | null
  profiltyp: string | null
  kreativitaet: string | null
  eckdaten: Record<string, unknown> | null
  passungsplan: Passungsplan | null
}

/** Analyse aus n8n: Zuordnung Anforderungen ↔ Belege (Felder können fehlen, wenn die KI sie weglässt). */
export interface Passungsplan {
  profiltyp?: string
  passung?: string
  roter_faden?: string
  kernbotschaft?: string
  zuordnung?: { anforderung: string; beleg: string; staerke: string }[]
  unterschaetzte_belege?: string[]
  luecken?: string[]
  umgang_mit_luecken?: string
  motivation_anker?: string[]
  sprachniveau?: string
}

/** Felder, die der Nutzer auf der Bewerbungsseite selbst ändern darf. */
export type BewerbungAenderung = Partial<
  Pick<
    Bewerbung,
    | 'status'
    | 'naechster_schritt'
    | 'naechster_schritt_am'
    | 'kanal'
    | 'interview_termin'
    | 'notizen'
    | 'betreff'
    | 'anschreiben'
    | 'anschreiben_json'
  >
>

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
> & {
  /** „hoch“ | „mittel“ | „gering“ aus dem Passungsplan */
  passung: string | null
}

/** Eine Zeile der Tabelle `bewerbungen_verlauf` (nur lesen, wird per Trigger geschrieben). */
export interface VerlaufEintrag {
  id: number
  bewerbung_id: string
  user_id: string
  geaendert_am: string
  status_alt: BewerbungStatus | null
  status_neu: BewerbungStatus
}

// ---------- n8n-Schnittstelle (CLAUDE.md Abschnitt 5) ----------

/** Die fünf Kreativitätsstufen fürs Anschreiben. */
export type Kreativitaet = 1 | 2 | 3 | 4 | 5

export interface ErstellenAnfrage {
  job_text?: string
  job_url?: string
  hinweise?: string
  kreativitaet: Kreativitaet
  trotz_duplikat: boolean
}

export interface AnschreibenTeile {
  betreff: string
  anrede: string
  haupttext: string
  schlusssatz: string
  grussformel: string
  absender_name: string
  /** Kerngedanke je Absatz des Haupttexts (gleiche Reihenfolge). Fehlt bei älteren Anschreiben. */
  leitsaetze?: string[]
}

/** Antwort 200 */
export interface ErstellenErfolg {
  status: 'ok'
  bewerbung_id: string
  eckdaten?: Record<string, unknown>
  passung?: { profiltyp: string; passung: string; kernbotschaft: string; luecken: string[] }
  anschreiben: AnschreibenTeile
  qualitaet: { woerter: number; floskeln: string[] }
}

/** Antwort 409 */
export interface FruehereBewerbung {
  id: string
  firma: string
  stelle: string
  erstellt_am: string
  status: string
}

export interface NeuSchreibenAnfrage {
  bewerbung_id: string
  kreativitaet: Kreativitaet
  wuensche?: string
}

/** Ein markierter Absatz mit Änderungswunsch (nr zählt ab 1 im Haupttext). */
export interface AbsatzAuftrag {
  nr: number
  text: string
  wunsch: string
}

export interface AbsaetzeAnfrage {
  bewerbung_id: string
  modus: 'absaetze'
  aenderungen: AbsatzAuftrag[]
  anschreiben_aktuell: string
}

export interface AbsaetzeErfolg {
  status: 'ok'
  absaetze: { nr: number; text: string; leitsatz?: string }[]
}

/** Fehlercodes, die n8n bei 400 zurückgibt */
export type N8nFehlerCode = 'keine_anzeige' | 'kein_profil' | 'zu_wenig_angaben' | 'url_nicht_lesbar'
