import { createClient } from '@supabase/supabase-js'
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

/** Schickt einen Login-Link an die E-Mail-Adresse. */
export async function sendeMagicLink(email: string) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      // Nach dem Klick auf den Link landet man wieder in dieser App.
      emailRedirectTo: window.location.origin,
    },
  })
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

// ---------- Bewerbungen ----------

const TRACKER_SPALTEN =
  // passung:passungsplan->>passung holt nur dieses eine Feld aus dem JSON – nicht den ganzen Passungsplan.
  'id, erstellt_am, firma, stelle, ort, bewerbungsfrist, status, beworben_am, naechster_schritt, naechster_schritt_am, passung:passungsplan->>passung'

/**
 * Lädt alle eigenen Bewerbungen für den Tracker.
 * Wir filtern nicht nach user_id: Das erledigt RLS in der Datenbank – fremde Zeilen kommen gar nicht erst an.
 */
export async function ladeBewerbungen() {
  const { data, error } = await supabase
    .from('bewerbungen')
    .select(TRACKER_SPALTEN)
    .order('erstellt_am', { ascending: false })
  return { bewerbungen: (data ?? []) as BewerbungKurz[], error }
}

/**
 * Ändert den Status. Die Antwort enthält die Zeile, wie sie nach den Triggern aussieht –
 * also z. B. mit dem automatisch gesetzten beworben_am.
 */
export async function aendereStatus(id: string, status: BewerbungStatus) {
  const { data, error } = await supabase
    .from('bewerbungen')
    .update({ status })
    .eq('id', id)
    .select(TRACKER_SPALTEN)
    .single()
  return { bewerbung: data as BewerbungKurz | null, error }
}

/** Status, Termin und Notizen für den Kreislauf im Karrierecoach. Ohne Anzeigentext und Anschreiben. */
export async function ladeRueckmeldungen() {
  const { data, error } = await supabase
    .from('bewerbungen')
    .select('id, firma, stelle, status, interview_termin, notizen, naechster_schritt, aktualisiert_am')
    .order('aktualisiert_am', { ascending: false })
  return { rueckmeldungen: (data ?? []) as Rueckmeldung[], error }
}

/** Bewerbungen für die Gesprächsvorbereitung: Analyse und Termin, ohne den Anzeigentext. */
export async function ladeGespraeche() {
  const { data, error } = await supabase
    .from('bewerbungen')
    .select('id, firma, stelle, status, interview_termin, passungsplan, job_url, job_text, anschreiben, eckdaten')
    .order('erstellt_am', { ascending: false })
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
