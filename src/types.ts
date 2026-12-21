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
  /** Selbst gewählte Hauptfarbe als #rrggbb. Fehlt sie, gilt die Farbe des Formats. */
  farbe?: string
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
  /** Fehlen, solange die Migration 20261218_pfade_stellen_gespraech.sql nicht gelaufen ist. */
  pfad_id?: string | null
  passung?: string | null
  nachbereitung?: Nachbereitung | null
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
  /** Fehlen, solange die Migration 20261218_pfade_stellen_gespraech.sql nicht gelaufen ist. */
  uebung?: Uebung | null
  nachbereitung?: Nachbereitung | null
}

// ---------- Gespräch üben ----------

export const FRAGE_ARTEN = ['einstieg', 'fachlich', 'verhalten', 'luecke', 'motivation', 'rahmen'] as const
export type FrageArt = (typeof FRAGE_ARTEN)[number]

export interface UebungFrage {
  id: string
  frage: string
  art: FrageArt
  /** Worauf es bei der Antwort ankommt. Wird erst nach der eigenen Antwort gezeigt. */
  worauf: string
}

export interface UebungRueckmeldung {
  gut: string[]
  fehlt: string[]
  besser: string
  /** Titel einer Beispielgeschichte aus der eigenen Sammlung, die hier passen würde. Sonst leer. */
  geschichte: string
}

export interface UebungAntwort {
  frage_id: string
  antwort: string
  rueckmeldung: UebungRueckmeldung | null
  am: string
}

/** Das Probegespräch zu einer Bewerbung. Liegt in `bewerbungen.uebung`. */
export interface Uebung {
  erstellt_am: string
  fragen: UebungFrage[]
  antworten: UebungAntwort[]
}

export const EINDRUCK_WERTE = ['gut', 'gemischt', 'schlecht'] as const
export type Eindruck = (typeof EINDRUCK_WERTE)[number]

/** Was nach dem echten Gespräch festgehalten wird. Liegt in `bewerbungen.nachbereitung` und fließt in die Pfad-Prüfung. */
export interface Nachbereitung {
  am: string
  eindruck: Eindruck | ''
  fragen: string
  schwierig: string
  gelernt: string
}

/** Eine Zeile der Tabelle `geschichten`: ein Erlebnis, das sich in vielen Gesprächen erzählen lässt. */
export interface Geschichte {
  id: string
  user_id: string
  erstellt_am: string
  aktualisiert_am: string
  titel: string
  situation: string
  aufgabe: string
  handlung: string
  ergebnis: string
  themen: string[]
}

export type GeschichteEingabe = Pick<Geschichte, 'titel' | 'situation' | 'aufgabe' | 'handlung' | 'ergebnis' | 'themen'>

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
  /** Zu welchem Pfad aus dem Karrierecoach die Bewerbung gehört. Fehlt vor der Migration 20261218. */
  pfad_id?: string | null
  uebung?: Uebung | null
  nachbereitung?: Nachbereitung | null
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
  /** Konkrete Anknüpfungspunkte aus der Anzeige (neuere Analysen). */
  firma_bezug?: string[]
  /** Entscheidung der Person je Lücke, aus dem Schritt „Prüfen“. */
  luecken_plan?: LueckenEntscheidung[]
  /** Belege, die die Person selbst nachgetragen hat. */
  eigene_belege?: EigenerBeleg[]
  /** Wünsche vom Formular „Neue Bewerbung“, bis das Anschreiben geschrieben ist. */
  hinweise?: string
}

export type LueckenUmgang = 'ueberbruecken' | 'ansprechen' | 'weglassen'

export interface LueckenEntscheidung {
  luecke: string
  umgang: LueckenUmgang
  /** Was die Person dazu doch vorweisen kann. Leer, wenn nichts. */
  beleg: string
}

export interface EigenerBeleg {
  anforderung: string
  beleg: string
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
    | 'pfad_id'
  >
>

/** Die Spalten, die der Tracker braucht. Lange Texte (Anzeige, Anschreiben) laden wir dort nicht. */
export type BewerbungKurz = Pick<
  Bewerbung,
  | 'id'
  | 'erstellt_am'
  | 'aktualisiert_am'
  | 'firma'
  | 'stelle'
  | 'ort'
  | 'job_url'
  | 'bewerbungsfrist'
  | 'status'
  | 'beworben_am'
  | 'interview_termin'
  | 'naechster_schritt'
  | 'naechster_schritt_am'
> & {
  /** „hoch“ | „mittel“ | „gering“ aus dem Passungsplan */
  passung: string | null
  /** Fehlt vor der Migration 20261218. */
  pfad_id?: string | null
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
  /** Pfad aus dem Karrierecoach, zu dem die Bewerbung zählt. */
  pfad_id?: string
  /** true: nur Anzeige prüfen und Bewerbung anlegen, das Anschreiben kommt später. */
  nur_pruefen?: boolean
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
  /** Welche Anforderung die KI in welchem Absatz belegt hat (0 = gar nicht). Stand der letzten KI-Fassung. */
  abdeckung?: { anforderung: string; absatz: number }[]
}

/** Antwort 200 */
export interface ErstellenErfolg {
  status: 'ok'
  bewerbung_id: string
  eckdaten?: Record<string, unknown>
  passung?: { profiltyp: string; passung: string; kernbotschaft: string; luecken: string[] }
  /** null, wenn nur geprüft wurde. */
  anschreiben: AnschreibenTeile | null
  qualitaet: { woerter: number; floskeln: string[] } | null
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
  luecken_plan?: LueckenEntscheidung[]
  eigene_belege?: EigenerBeleg[]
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
  /** Gesetzt, sobald die Person sich auf diese Richtung als Pfad festgelegt hat. Sonst null. */
  pfad_seit: string | null
  pfad_haupt: boolean
  /** „Ich glaube, das passt, weil …“ */
  hypothese: string
  /** Ein günstiger Versuch, der die Hypothese prüft. */
  test: string
  /** Woran die Person merkt, dass der Pfad nicht trägt. */
  abbruch: string
  /** Datum als 'YYYY-MM-DD', an dem der Pfad wieder angesehen wird. */
  pruefen_am: string | null
  pruefungen: PfadPruefung[]
  /** Berufsbezeichnungen für die Stellensuche. */
  suchbegriffe: string[]
  /** Die Strategie: Etappen zwischen Punkt A und dem Stern, in der Reihenfolge, in der sie anstehen. */
  etappen: Etappe[]
  /** Der Absatz oben auf dem Lebenslauf, zugeschnitten auf dieses Ziel. Leer = der allgemeine Absatz gilt. */
  profiltext: string
  /** Zukunftsprüfung der KI zu diesem Ziel. Fehlt, solange keine gemacht wurde oder die Spalte noch nicht existiert. */
  zukunft?: Zukunft | null
}

export const ZUKUNFT_LAGEN = ['ki_uebernimmt', 'ki_hilft', 'bleibt'] as const
export type ZukunftLage = (typeof ZUKUNFT_LAGEN)[number]

/** Was die KI zur Zukunft einer Arbeit einschätzt. Nur zur Information, nichts wird danach gewichtet. */
export interface ZukunftInhalt {
  /** Wohin sich diese Art Arbeit bewegt, in wenigen Sätzen. */
  grosses_bild: string
  /** Ein Satz: eher einzelne Aufgabe oder Bündel. */
  einordnung: string
  aufgaben: { aufgabe: string; lage: ZukunftLage; warum: string }[]
  dein_vorteil: string[]
  hebel: string[]
  offen: string[]
}

export interface Zukunft extends ZukunftInhalt {
  erstellt_am: string
}

export interface ZukunftAnfrage {
  idee: Pick<Idee, 'titel' | 'a_satz' | 'stern_satz' | 'welt_satz'>
  staerken: string[]
  erfahrung: string
}

/** Ein Abschnitt des Wegs zum Stern. */
export interface Etappe {
  id: string
  text: string
  erledigt: boolean
}

export const ETAPPEN_MAX = 7

/** Richtwert: Drei Pfade lassen sich gut gleichzeitig verfolgen. Eins reicht, mehr ist erlaubt. */
export const PFAD_RICHTWERT = 3
/** Technische Obergrenze, die auch die Datenbank durchsetzt. */
export const PFAD_GRENZE = 6

/** Ein Ziel, das der Coach im Gespräch vorschlägt: Richtung, Stern, Strecke und die Etappen dorthin. */
export interface ZielVorschlag extends IdeeEntwurf {
  etappen: string[]
}

export interface StrategieAnfrage {
  idee: Pick<Idee, 'titel' | 'a_satz' | 'stern_satz' | 'strecke' | 'weil' | 'welt_satz' | 'hypothese'>
  rahmen: { ort: string; zeit: Zeit | ''; geld: Geld | '' }
  staerken: string[]
  etappen_bisher: { text: string; erledigt: boolean }[]
  merkzettel: string
}

/** Abstand zwischen zwei Pfad-Prüfungen in Tagen. */
export const PRUEF_ABSTAND_TAGE = 28

export const PFAD_ENTSCHEIDUNGEN = ['weiter', 'anpassen', 'beenden'] as const
export type PfadEntscheidung = (typeof PFAD_ENTSCHEIDUNGEN)[number]

/** Eine abgeschlossene Pfad-Prüfung. Die Entscheidung trifft die Person, nicht die KI. */
export interface PfadPruefung {
  am: string
  entscheidung: PfadEntscheidung
  notiz: string
}

/** Felder, die die Person an einem Pfad pflegt. */
export type PfadAenderung = Partial<
  Pick<Idee, 'hypothese' | 'test' | 'abbruch' | 'pruefen_am' | 'suchbegriffe' | 'etappen' | 'profiltext'>
>

export interface PfadVorschlagAnfrage {
  idee: Pick<Idee, 'titel' | 'a_satz' | 'stern_satz' | 'strecke' | 'weil' | 'welt_satz' | 'naechster_blick'>
  bild: { bereich: BildBereich; text: string }[]
  /** Offene Fragen und Tests aus der Weltkarte, falls es eine gibt. */
  unklar: { frage: string; test: string }[]
}

export interface PfadVorschlagErfolg {
  hypothese: string
  test: string
  abbruch: string
}

export interface PfadPruefungAnfrage {
  pfad: Pick<Idee, 'titel' | 'stern_satz' | 'hypothese' | 'test' | 'abbruch'> & { seit: string }
  bewerbungen: {
    firma: string
    stelle: string
    status: string
    passung: string
    notizen: string
    nachbereitung: string
  }[]
  fruehere_pruefungen: PfadPruefung[]
}

export interface PfadPruefungErfolg {
  lesart: string
  muster: string[]
  empfehlung: PfadEntscheidung
  begruendung: string
  naechster_schritt: string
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
  /** Etappen von Punkt A zum Stern, falls die KI sie mitliefert. */
  etappen?: string[]
}

export interface SitzungAnfrage {
  rahmen: typeof RAHMEN
  du: DuEingabe
  welt_notizen?: string
  /** Was der Coach sich aus dem offenen Gespräch gemerkt hat. */
  merkzettel?: string
  /** Bestätigte und belegte Punkte aus dem Bild von dir. Fehlt, wenn es noch keine gibt. */
  bild?: { bereich: BildBereich; text: string; regal?: Regal; herkunft?: Herkunft }[]
}

// ---------- Karrierecoach: KI als Denkpartner ----------

/** Want-Box laut Wait But Why: Interesse und Können gehören zu „wer du bist“, nicht zur Welt. */
export const BILD_BEREICHE = ['interesse', 'koennen', 'antrieb', 'rahmen', 'grenzen'] as const
export type BildBereich = (typeof BILD_BEREICHE)[number]

/** belegt = steht so im Lebenslauf. vermutung = die KI schließt es, die Person entscheidet. */
export type BildArt = 'belegt' | 'vermutung'
export type BildUrteil = 'offen' | 'stimmt' | 'stimmt_nicht' | 'korrigiert'

/** Die fünf Lebensbereiche, aus denen Wünsche an die Arbeit kommen (nach Tim Urban, in eigenen Worten). */
export const ARME = ['persoenlich', 'sozial', 'lebensstil', 'moralisch', 'praktisch'] as const
export type Arm = (typeof ARME)[number]

/** Rangfolge der Wünsche: vom Unverhandelbaren bis zu dem, was bewusst wegfällt. */
export const REGALE = ['unverhandelbar', 'oben', 'mitte', 'unten', 'weg'] as const
export type Regal = (typeof REGALE)[number]

/** So viele Wünsche dürfen unverhandelbar sein. Mehr heißt, dass keiner es wirklich ist. */
export const UNVERHANDELBAR_MAX = 3

/** Wessen Wunsch das ist: der eigene oder einer, den Eltern, Umfeld oder Gewohnheit mitgegeben haben. */
export const HERKUNFT_WERTE = ['meins', 'uebernommen', 'unklar'] as const
export type Herkunft = (typeof HERKUNFT_WERTE)[number]

export interface BildPunkt {
  id: string
  bereich: BildBereich
  /** Bei „korrigiert“ steht hier die Fassung der Person. */
  text: string
  beleg: string
  art: BildArt
  urteil: BildUrteil
  seit: string
  /** Die drei folgenden Felder gehören zum freiwilligen Tiefgang. Ohne ihn fehlen sie. */
  arm?: Arm
  regal?: Regal
  herkunft?: Herkunft
}

/** Was die Person im Tiefgang an einem Punkt einstellt. Ein leerer String nimmt die Einordnung zurück. */
export type PunktEinordnung = { arm?: Arm | ''; regal?: Regal | ''; herkunft?: Herkunft | '' }

export interface KonflikteAnfrage {
  wuensche: { text: string; regal: Regal; arm: Arm | ''; herkunft: Herkunft | '' }[]
  rahmen: { zeit: Zeit | ''; geld: Geld | '' }
}

export interface KonflikteErfolg {
  konflikte: { a: string; b: string; warum: string; frage: string }[]
  hinweis: string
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
  /** Lebensbereich, falls die KI den Punkt als Wunsch einordnet. */
  arm?: Arm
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
  /** Lebensbereiche, zu denen noch kein Wunsch im Bild steht. Nur gesetzt, wenn die Person den Tiefgang nutzt. */
  arme_offen?: Arm[]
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

// ---------- Karrierecoach: offenes Gespräch ----------

export interface CoachNachricht {
  rolle: 'du' | 'coach'
  text: string
  am: string
  /** Ein Ziel, das der Coach mit dieser Nachricht vorschlägt. */
  ziel?: ZielVorschlag
  /** true, sobald die Person das vorgeschlagene Ziel in den Zielpool gelegt hat. */
  ziel_uebernommen?: boolean
}

/** Eine Zeile der Tabelle `coach_gespraech`. Der Merkzettel ist das Gedächtnis des Coachs. */
export interface CoachGespraech {
  aktualisiert_am: string | null
  verlauf: CoachNachricht[]
  merkzettel: string
}

/** Was der Coach bei jeder Nachricht über die Person weiß. Alles kommt aus dem, was schon gespeichert ist. */
export interface GespraechAnfrage {
  nachricht: string
  verlauf: CoachNachricht[]
  merkzettel: string
  erfahrung: string
  rahmen: Omit<DuEingabe, 'erfahrung'>
  punkte: { bereich: BildBereich; text: string; urteil: BildUrteil; regal?: Regal; herkunft?: Herkunft }[]
  ziele: {
    titel: string
    stand: 'hauptpfad' | 'pfad' | 'zielpool' | 'vorschlag'
    stern_satz: string
    hypothese: string
    gelernt: string
    strecke: Strecke
    /** Die Strategie zum Ziel. Erledigte Etappen beginnen mit „[erledigt]“. */
    etappen: string[]
  }[]
  welt_notizen: string
  rueckmeldungen: { firma: string; stelle: string; status: string; notizen: string }[]
}

export interface GespraechErfolg {
  antwort: string
  neue_punkte: BildPunktEntwurf[]
  merkzettel: string
  ziel_vorschlag: ZielVorschlag | null
}

export interface SitzungErfolg {
  welt: { text: string; offen: string }
  ideen: IdeeEntwurf[]
}

/** Eine Zeile der Tabelle `ki_nutzung`: ein KI-Aufruf mit Tokens und geschätzten Kosten. */
export interface KiNutzung {
  id: string
  user_id: string
  email: string | null
  erstellt_am: string
  pfad: string
  modell: string
  tokens_ein: number
  tokens_aus: number
  kosten_usd: number
}
