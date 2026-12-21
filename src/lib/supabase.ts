import { createClient, type PostgrestError } from '@supabase/supabase-js'
import type {
  Bewerbung,
  BewerbungAenderung,
  BewerbungKurz,
  BewerbungStatus,
  GespraechKurz,
  Rueckmeldung,
  LebenslaufDokument,
  Profil,
  ProfilEingabe,
  VerlaufEintrag,
  KiNutzung,
} from '../types'

// Vite stellt nur Variablen mit dem Präfix VITE_ im Browser bereit.
// Alles, was hier steht, ist für jeden Besucher sichtbar – deshalb nur der Anon Key.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'VITE_SUPABASE_URL oder VITE_SUPABASE_ANON_KEY fehlt. Bitte .env.local anlegen (Vorlage: .env.example) und den Dev-Server neu starten.',
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

/** Schickt einen Login-Link an die E-Mail-Adresse. Bleibt für Konten ohne Passwort. */
export async function sendeMagicLink(email: string) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: window.location.origin,
    },
  })
  return { error }
}

/** Anmeldung mit dem Passwort, das die Person selbst gesetzt hat. */
export async function anmeldenMitPasswort(email: string, passwort: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password: passwort })
  return { error }
}

/**
 * Legt ein Konto mit eigenem Passwort an. Die Freigabe bleibt einmalig:
 * Danach reicht dieses Passwort, ohne neuen Link und ohne zweite Freigabe.
 */
export async function registrierenMitPasswort(email: string, passwort: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password: passwort,
    options: { emailRedirectTo: window.location.origin },
  })
  return { data, error }
}

/** Schickt eine Mail zum Festlegen oder Zurücksetzen des Passworts. */
export async function sendePasswortLink(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/passwort-neu`,
  })
  return { error }
}

/** Setzt das Passwort der aktuell eingeloggten Person, auch nach dem Link aus der Mail. */
export async function setzePasswort(passwort: string) {
  const { error } = await supabase.auth.updateUser({ password: passwort })
  return { error }
}

export async function abmelden() {
  await supabase.auth.signOut()
}

// ---------- Profil ----------

/** Lädt das eigene Profil. Gibt null zurück, wenn noch keins gespeichert wurde. */
export async function ladeProfil(userId: string) {
  const { data, error } = await supabase
    .from('profile')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle() // maybeSingle: 0 Zeilen sind kein Fehler, sondern null
  return { profil: data as Profil | null, error }
}

/**
 * Speichert das Profil. "upsert" = anlegen, falls es noch keins gibt, sonst ändern.
 * Dafür braucht es die INSERT- und die UPDATE-Policy auf `profile`.
 */
export async function speichereProfil(userId: string, eingabe: ProfilEingabe) {
  const { data, error } = await supabase
    .from('profile')
    .upsert(
      { ...eingabe, user_id: userId, aktualisiert_am: new Date().toISOString() },
      { onConflict: 'user_id' },
    )
    .select()
    .single()
  return { profil: data as Profil | null, error }
}

// ---------- Unterschrift (Supabase Storage) ----------
// Privater Bucket „unterschriften“, je Person ein Ordner mit der user_id (siehe supabase/migrations/20261109_unterschrift.sql).
// Storage hat eigene Zeilen-Rechte: Fremde Ordner sind weder lesbar noch beschreibbar.

const UNTERSCHRIFT_BUCKET = 'unterschriften'
const unterschriftPfad = (userId: string) => `${userId}/unterschrift.png`

/** Lädt die eigene Unterschrift als Bild. `bild` ist null, wenn noch keine hinterlegt ist. */
export async function ladeUnterschrift(userId: string) {
  const { data, error } = await supabase.storage.from(UNTERSCHRIFT_BUCKET).download(unterschriftPfad(userId))
  // „nicht gefunden“ ist kein Fehler, sondern heißt: noch keine Unterschrift hinterlegt.
  if (error && /not.?found/i.test(error.message)) return { bild: null, error: null }
  return { bild: data, error }
}

/** Speichert (oder ersetzt) die eigene Unterschrift. */
export async function speichereUnterschrift(userId: string, bild: Blob) {
  const { error } = await supabase.storage
    .from(UNTERSCHRIFT_BUCKET)
    .upload(unterschriftPfad(userId), bild, { upsert: true, contentType: 'image/png', cacheControl: '0' })
  return { error }
}

export async function loescheUnterschrift(userId: string) {
  const { error } = await supabase.storage.from(UNTERSCHRIFT_BUCKET).remove([unterschriftPfad(userId)])
  return { error }
}

// ---------- Profilfoto (Supabase Storage) ----------
// Privater Bucket „profilfotos“, je Person ein Ordner mit der user_id (siehe supabase/migrations/20261220_profilfoto.sql).

const FOTO_BUCKET = 'profilfotos'
const fotoPfad = (userId: string) => `${userId}/foto.jpg`

/** Lädt das eigene Profilfoto. `bild` ist null, wenn noch keins hinterlegt ist. */
export async function ladeProfilfoto(userId: string) {
  const { data, error } = await supabase.storage.from(FOTO_BUCKET).download(fotoPfad(userId))
  if (error && /not.?found|bucket/i.test(error.message)) return { bild: null, error: /bucket/i.test(error.message) ? error : null }
  return { bild: data, error }
}

export async function speichereProfilfoto(userId: string, bild: Blob) {
  const { error } = await supabase.storage
    .from(FOTO_BUCKET)
    .upload(fotoPfad(userId), bild, { upsert: true, contentType: 'image/jpeg', cacheControl: '0' })
  return { error }
}

export async function loescheProfilfoto(userId: string) {
  const { error } = await supabase.storage.from(FOTO_BUCKET).remove([fotoPfad(userId)])
  return { error }
}

// ---------- Bewerbungen ----------

const TRACKER_SPALTEN =
  // passung:passungsplan->>passung holt nur dieses eine Feld aus dem JSON – nicht den ganzen Passungsplan.
  'id, erstellt_am, aktualisiert_am, firma, stelle, ort, job_url, bewerbungsfrist, status, beworben_am, interview_termin, naechster_schritt, naechster_schritt_am, passung:passungsplan->>passung'

/** true, wenn eine Spalte aus supabase/migrations/20261218_pfade_stellen_gespraech.sql noch fehlt. */
export function spalteFehlt(error: PostgrestError | null): boolean {
  return Boolean(error && (error.code === '42703' || error.code === 'PGRST204'))
}

export const PFADE_HINWEIS =
  'Dafür fehlt noch ein Teil der Datenbank. Bitte die Datei supabase/migrations/20261218_pfade_stellen_gespraech.sql im Supabase-SQL-Editor ausführen und die Seite neu laden.'

/** Solange die Migration 20261218 fehlt, fragen wir die neuen Spalten nach dem ersten Fehlschlag nicht mehr ab. */
let neueSpaltenDa = true

/**
 * Führt eine Abfrage erst mit den neuen Spalten aus (pfad_id, uebung, nachbereitung) und, falls es sie
 * noch nicht gibt, ohne sie. So bleiben Tracker und Gesprächsvorbereitung auch vor der Migration benutzbar.
 */
async function mitNeuenSpalten(
  abfrage: (spalten: string) => PromiseLike<{ data: unknown; error: PostgrestError | null }>,
  alt: string,
  neu: string,
) {
  if (neueSpaltenDa) {
    const ergebnis = await abfrage(`${alt}, ${neu}`)
    if (!spalteFehlt(ergebnis.error)) return ergebnis
    neueSpaltenDa = false
  }
  return abfrage(alt)
}

/**
 * Lädt alle eigenen Bewerbungen für den Tracker.
 * Wir filtern nicht nach user_id: Das erledigt RLS in der Datenbank – fremde Zeilen kommen gar nicht erst an.
 */
export async function ladeBewerbungen() {
  const { data, error } = await mitNeuenSpalten(
    (spalten) => supabase.from('bewerbungen').select(spalten).order('erstellt_am', { ascending: false }),
    TRACKER_SPALTEN,
    'pfad_id',
  )
  return { bewerbungen: (data ?? []) as BewerbungKurz[], error }
}

/** Links der Anzeigen, zu denen es schon eine Bewerbung gibt. Die Stellensuche markiert damit Treffer. */
export async function ladeJobUrls() {
  const { data, error } = await supabase.from('bewerbungen').select('id, job_url').not('job_url', 'is', null)
  return { eintraege: (data ?? []) as { id: string; job_url: string }[], error }
}

/**
 * Ändert den Status. Die Antwort enthält die Zeile, wie sie nach den Triggern aussieht –
 * also z. B. mit dem automatisch gesetzten beworben_am.
 */
export async function aendereStatus(id: string, status: BewerbungStatus) {
  const { data, error } = await mitNeuenSpalten(
    (spalten) => supabase.from('bewerbungen').update({ status }).eq('id', id).select(spalten).single(),
    TRACKER_SPALTEN,
    'pfad_id',
  )
  return { bewerbung: data as BewerbungKurz | null, error }
}

/**
 * Ändert im Tracker den nächsten Schritt samt Datum und gibt die Zeile zurück, wie sie danach aussieht.
 * Leere Werte (null) nehmen den Schritt weg.
 */
export async function setzeNaechstenSchritt(id: string, schritt: string | null, am: string | null) {
  const { data, error } = await mitNeuenSpalten(
    (spalten) =>
      supabase.from('bewerbungen').update({ naechster_schritt: schritt, naechster_schritt_am: am }).eq('id', id).select(spalten).single(),
    TRACKER_SPALTEN,
    'pfad_id',
  )
  return { bewerbung: data as BewerbungKurz | null, error }
}

/** Eine Bewerbung mit dem Profiltext, der für sie in den Lebenslauf geschrieben wurde (leer, wenn noch keiner). */
export interface LebenslaufFassungZeile {
  id: string
  firma: string
  stelle: string
  profiltext: string | null
}

/** Die letzten Bewerbungen mit Stellenanzeige, für die Übersicht auf der Lebenslauf-Seite. */
export async function ladeLebenslaufFassungen() {
  const { data, error } = await supabase
    .from('bewerbungen')
    .select('id, firma, stelle, profiltext:lebenslauf_json->>kurzprofil')
    .not('job_text', 'is', null)
    .order('erstellt_am', { ascending: false })
    .limit(20)
  return { zeilen: (data ?? []) as LebenslaufFassungZeile[], error }
}

/**
 * Löscht mehrere Bewerbungen auf einmal. RLS sorgt dafür, dass es nur die eigenen trifft.
 * Gibt zurück, welche wirklich gelöscht wurden: Fehlt das Recht zum Löschen, meldet die Datenbank
 * keinen Fehler, sondern löscht einfach nichts.
 */
export async function loescheBewerbungen(ids: string[]) {
  const { data, error } = await supabase.from('bewerbungen').delete().in('id', ids).select('id')
  return { geloescht: ((data ?? []) as { id: string }[]).map((zeile) => zeile.id), error }
}

/** Ordnet eine Bewerbung einem Pfad zu (oder keinem, mit null). */
export async function setzePfad(id: string, pfadId: string | null) {
  const { error } = await supabase.from('bewerbungen').update({ pfad_id: pfadId }).eq('id', id)
  return { error }
}

/** Status, Termin und Notizen für den Kreislauf im Karrierecoach. Ohne Anzeigentext und Anschreiben. */
export async function ladeRueckmeldungen() {
  const { data, error } = await mitNeuenSpalten(
    (spalten) => supabase.from('bewerbungen').select(spalten).order('aktualisiert_am', { ascending: false }),
    'id, firma, stelle, status, interview_termin, notizen, naechster_schritt, aktualisiert_am, passung:passungsplan->>passung',
    'pfad_id, nachbereitung',
  )
  return { rueckmeldungen: (data ?? []) as Rueckmeldung[], error }
}

/** Bewerbungen für die Gesprächsvorbereitung: Analyse und Termin, ohne den Anzeigentext. */
export async function ladeGespraeche() {
  const { data, error } = await mitNeuenSpalten(
    (spalten) => supabase.from('bewerbungen').select(spalten).order('erstellt_am', { ascending: false }),
    'id, firma, stelle, status, interview_termin, passungsplan, job_url, job_text, anschreiben, eckdaten',
    'uebung, nachbereitung',
  )
  return { gespraeche: (data ?? []) as GespraechKurz[], error }
}

/** Legt den Anzeigentext nachträglich ab, wenn er beim Erstellen fehlte. */
export async function speichereStellenanzeige(id: string, jobText: string) {
  const { error } = await supabase.from('bewerbungen').update({ job_text: jobText }).eq('id', id)
  return { error }
}

/** Speichert die Fassung für diese Stelle. Nur der Profiltext oben ist angepasst. */
export async function speichereBewerbungsLebenslauf(id: string, dokument: LebenslaufDokument) {
  const { error } = await supabase.from('bewerbungen').update({ lebenslauf_json: dokument }).eq('id', id)
  return { error }
}

/** Lädt eine Bewerbung mit allen Spalten. null, wenn es sie nicht gibt oder sie jemand anderem gehört (RLS). */
export async function ladeBewerbung(id: string) {
  const { data, error } = await supabase.from('bewerbungen').select('*').eq('id', id).maybeSingle()
  return { bewerbung: data as Bewerbung | null, error }
}

/** Speichert geänderte Felder und gibt die Zeile so zurück, wie sie nach den Triggern aussieht. */
export async function aktualisiereBewerbung(id: string, aenderung: BewerbungAenderung) {
  const { data, error } = await supabase.from('bewerbungen').update(aenderung).eq('id', id).select('*').single()
  return { bewerbung: data as Bewerbung | null, error }
}

export async function loescheBewerbung(id: string) {
  const { error } = await supabase.from('bewerbungen').delete().eq('id', id)
  return { error }
}

/** Statusverlauf einer Bewerbung, älteste Einträge zuerst. */
export async function ladeVerlauf(bewerbungId: string) {
  const { data, error } = await supabase
    .from('bewerbungen_verlauf')
    .select('*')
    .eq('bewerbung_id', bewerbungId)
    .order('geaendert_am', { ascending: true })
  return { verlauf: (data ?? []) as VerlaufEintrag[], error }
}

/**
 * KI-Nutzung. RLS liefert der Person nur die eigenen Zeilen, Admins alle.
 * Höchstens 5000 Zeilen, neueste zuerst – für den kleinen Nutzerkreis reicht das.
 */
export async function ladeKiNutzung(anzahl = 50) {
  const { data, error } = await supabase
    .from('ki_nutzung')
    .select('id, user_id, email, erstellt_am, pfad, modell, tokens_ein, tokens_aus, kosten_usd')
    .order('erstellt_am', { ascending: false })
    .limit(anzahl)
  return { eintraege: (data ?? []) as KiNutzung[], error }
}

export interface KiNutzungSumme {
  user_id: string
  email: string | null
  aufrufe: number
  tokens_ein: number
  tokens_aus: number
  kosten_usd: number
}

/**
 * Summen je Person, in der Datenbank gerechnet (Funktion ki_nutzung_summen aus 20261220_ki_nutzung.sql).
 * `fehlt` ist true, solange die Funktion noch nicht angelegt ist. Dann rechnet die Seite aus den Zeilen.
 */
export async function ladeKiNutzungSummen() {
  const { data, error } = await supabase.rpc('ki_nutzung_summen')
  const summen = ((data ?? []) as Record<string, unknown>[]).map((zeile) => ({
    user_id: String(zeile.user_id),
    email: typeof zeile.email === 'string' ? zeile.email : null,
    aufrufe: Number(zeile.aufrufe) || 0,
    tokens_ein: Number(zeile.tokens_ein) || 0,
    tokens_aus: Number(zeile.tokens_aus) || 0,
    kosten_usd: Number(zeile.kosten_usd) || 0,
  }))
  return { summen: summen as KiNutzungSumme[], fehlt: Boolean(error && (error.code === 'PGRST202' || error.code === '42883')), error }
}
