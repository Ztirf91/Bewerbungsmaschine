// Typen für Datenbank-Tabellen und API-Antworten.
// Sie beschreiben die Form der Daten, damit TypeScript Tippfehler bei Spaltennamen sofort meldet.

/** Eine Station im Lebenslauf. Leere Datumsfelder bleiben leer, nichts wird erfunden. */
export interface LebenslaufStation {
  von: string
  bis: string
  rolle: string
  arbeitgeber: string
  ort: string
  punkte: string[]
}

export interface LebenslaufAusbildung {
  von: string
  bis: string
  abschluss: string
  stelle: string
  ort: string
}

export const LEBENSLAUF_VORLAGEN = ['klassisch', 'modern', 'zweispaltig', 'elegant', 'zeitleiste'] as const
export type LebenslaufVorlage = (typeof LEBENSLAUF_VORLAGEN)[number]

/** Die gesetzte Fassung zum Verschicken. Der Rohtext im Profil bleibt davon unberührt. */
export interface LebenslaufDokument {
  kurzprofil: string
  stationen: LebenslaufStation[]
  ausbildung: LebenslaufAusbildung[]
  kenntnisse: string[]
  sprachen: string[]
  /** Gestaltung für Vorschau, PDF und Word. Fehlt sie, gilt „klassisch“. */
  vorlage?: LebenslaufVorlage
}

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
  lebenslauf_json: LebenslaufDokument | null
  aktualisiert_am: string | null
}

/** Die Felder, die der Nutzer auf der Lebenslauf-Seite selbst bearbeitet. Die gesetzte Fassung hat einen eigenen Speicher. */
export type ProfilEingabe = Omit<Profil, 'user_id' | 'aktualisiert_am' | 'lebenslauf_json'>

// ---------- Bewerbungen ----------

/** Alle erlaubten Status-Werte (gleiche Liste wie der CHECK in der Datenbank). */
export const STATUS_WERTE = ['Entwurf', 'Beworben', 'Interview', 'Absage', 'Zusage', 'Zurückgezogen'] as const
export type BewerbungStatus = (typeof STATUS_WERTE)[number]

export const KANAL_WERTE = ['Portal', 'E-Mail', 'Initiativ', 'Empfehlung'] as const
export type Kanal = (typeof KANAL_WERTE)[number]

/** Was der Karrierecoach als Rückmeldung aus Bewerbungen und Gesprächen zeigt. */
export interface Rueckmeldung {
  id: string
  firma: string | null
  stelle: string | null
  status: BewerbungStatus
  interview_termin: string | null
  notizen: string | null
  naechster_schritt: string | null
  aktualisiert_am: string
}

/** Eine Bewerbung, soweit die Gesprächsvorbereitung sie braucht. */
export interface GespraechKurz {
  id: string
  firma: string
  stelle: string
  status: BewerbungStatus
  interview_termin: string | null
  passungsplan: Passungsplan | null
  job_url: string | null
  job_text: string | null
  anschreiben: string | null
  eckdaten: Record<string, unknown> | null
}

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
  /** Lebenslauf für diese Stelle. Nur der Profiltext oben weicht von der Fassung im Menü ab. */
  lebenslauf_json: LebenslaufDokument | null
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

/** Karriere-Coach: Blickwinkel dieser Fassung. Spätere Anleitungen nutzen denselben Wert als Unterscheidung. */
export const RAHMEN = 'strecke' as const

export const ZEIT_WERTE = ['keine', 'monate', 'jahre'] as const
export type Zeit = (typeof ZEIT_WERTE)[number]

export const GELD_WERTE = ['reicht', 'knapp', 'bald'] as const
export type Geld = (typeof GELD_WERTE)[number]

/** Länge der Strecke zwischen Punkt A und dem Stern. */
export const STRECKE_WERTE = ['kurz', 'laenger', 'sehr_lang'] as const
export type Strecke = (typeof STRECKE_WERTE)[number]

export const IDEE_STATUS = ['vorschlag', 'erforschen', 'zurueckgestellt'] as const
export type IdeeStatus = (typeof IDEE_STATUS)[number]

/** Was die Person im Abschnitt „Du“ einträgt. Leere Auswahl bleibt ein leerer String. */
export interface DuEingabe {
  erfahrung: string
  ort: string
  zeit: Zeit | ''
  geld: Geld | ''
  menschen: string
  nicht_verhandelbar: string
  alltag: string
  nicht_mehr: string
  wem_zuliebe: string
}

/** Ein gespeicherter Stand. Jedes Speichern legt eine neue Zeile an. */
export interface DuStand {
  id: string
  user_id: string
  erstellt_am: string
  rahmen: string
  eingabe: DuEingabe
}

/** Eigene Notizen und die letzte Einschätzung zur Arbeitswelt. Eine Zeile pro Person. */
export interface WeltStand {
  user_id: string
  aktualisiert_am: string
  notizen: string
  text: string
  offen: string
}

/** Eine Richtung. `erforschen` ist die Merkliste und bleibt bei einem neuen Lauf stehen. */
export interface Idee {
  id: string
  user_id: string
  erstellt_am: string
  aktualisiert_am: string
  rahmen: string
  status: IdeeStatus
  titel: string
  a_satz: string
  stern_satz: string
  strecke: Strecke
  weil: string
  naechster_blick: string
  welt_satz: string
  /** Fehlt, solange die Migration 20261215 nicht gelaufen ist oder noch keine Karte erstellt wurde. */
  welt_karte?: WeltKarte | null
}

/** Felder, die die Person an einer Karte ändern darf, plus der Status der Karte. */
export type IdeeAenderung = Pick<Idee, 'status' | 'stern_satz' | 'strecke' | 'naechster_blick'>

/** Was n8n vorschlägt, bevor es eine Zeile in der Datenbank ist. */
export interface IdeeEntwurf {
  titel: string
  a_satz: string
  stern_satz: string
  strecke: Strecke
  weil: string
  naechster_blick: string
  welt_satz: string
}

export interface SitzungAnfrage {
  rahmen: typeof RAHMEN
  du: DuEingabe
  welt_notizen?: string
  /** Bestätigte und belegte Punkte aus dem Bild von dir. Fehlt, wenn es noch keine gibt. */
  bild?: { bereich: BildBereich; text: string }[]
}

// ---------- Karrierecoach: KI als Denkpartner ----------

/** Want-Box laut Wait But Why: Interesse und Können gehören zu „wer du bist“, nicht zur Welt. */
export const BILD_BEREICHE = ['interesse', 'koennen', 'antrieb', 'rahmen', 'grenzen'] as const
export type BildBereich = (typeof BILD_BEREICHE)[number]

/** belegt = steht so im Lebenslauf. vermutung = die KI schließt es, die Person entscheidet. */
export type BildArt = 'belegt' | 'vermutung'
export type BildUrteil = 'offen' | 'stimmt' | 'stimmt_nicht' | 'korrigiert'

export interface BildPunkt {
  id: string
  bereich: BildBereich
  /** Bei „korrigiert“ steht hier die Fassung der Person. */
  text: string
  beleg: string
  art: BildArt
  urteil: BildUrteil
  seit: string
}

export interface BildFrage {
  frage: string
  warum: string
  bereich: BildBereich
}

export interface BildStand {
  aktualisiert_am: string | null
  punkte: BildPunkt[]
  gespraech: { frage: string; antwort: string }[]
  frage: BildFrage | null
}

export interface BildPunktEntwurf {
  bereich: BildBereich
  text: string
  beleg: string
  art: BildArt
}

export interface BildAnfrage {
  /** frage: Gespräch starten/fortsetzen (Hauptweg). antwort: Antwort einarbeiten. entwurf: optional aus Unterlagen. */
  modus: 'entwurf' | 'antwort' | 'frage'
  lebenslauf: string
  zusatz: string
  rahmen: Omit<DuEingabe, 'erfahrung'>
  rueckmeldungen: { firma: string; stelle: string; status: string; notizen: string }[]
  punkte: { id: string; bereich: BildBereich; text: string; art: BildArt; urteil: BildUrteil }[]
  gespraech: { frage: string; antwort: string }[]
  antwort?: { frage: string; antwort: string }
}

export interface BildErfolg {
  neue_punkte: BildPunktEntwurf[]
  naechste_frage: BildFrage | null
}

/** Einschätzung der KI zu einem Ziel. `gelernt` schreibt die Person selbst. */
export interface WeltKarte {
  alltag: string
  einstieg: string[]
  wandel: string
  unklar: { frage: string; test: string }[]
  pruefen: string[]
  aus_rueckmeldungen: string
  gelernt: string
  erstellt_am: string
}

export type WeltKarteErfolg = Omit<WeltKarte, 'gelernt' | 'erstellt_am'>

export interface WeltKarteAnfrage {
  idee: Pick<Idee, 'titel' | 'a_satz' | 'stern_satz' | 'strecke' | 'welt_satz' | 'naechster_blick'>
  rahmen: { ort: string; zeit: Zeit | ''; geld: Geld | '' }
  staerken: string[]
  gelernt: string
  rueckmeldungen: { firma: string; stelle: string; status: string; notizen: string }[]
  karte_bisher: WeltKarteErfolg | null
}

export interface SitzungErfolg {
  welt: { text: string; offen: string }
  ideen: IdeeEntwurf[]
}
