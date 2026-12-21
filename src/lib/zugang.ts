import { kiBasisUrl, kiHeader } from './kiBasis'
import { supabase } from './supabase'

export type ZugangStatus = 'angefragt' | 'freigegeben' | 'gesperrt'

export interface Zugang {
  user_id: string
  email: string
  status: ZugangStatus
  angefragt_am: string
  entschieden_am: string | null
  notiz: string | null
}

/** Liest den eigenen Zugang. null = noch keine Zeile (soll angelegt werden). */
export async function ladeEigenenZugang(userId: string) {
  const { data, error } = await supabase.from('zugang').select('*').eq('user_id', userId).maybeSingle()
  return { zugang: data as Zugang | null, error }
}

/**
 * Legt beim ersten Login „angefragt“ an.
 * Bestehende Zeilen bleiben unangetastet (kein Upsert auf status).
 */
export async function meldeZugangAn(userId: string, email: string) {
  const { zugang: bestehend, error: leseFehler } = await ladeEigenenZugang(userId)
  if (leseFehler) return { zugang: null as Zugang | null, error: leseFehler }
  if (bestehend) return { zugang: bestehend, error: null }

  const { data, error } = await supabase
    .from('zugang')
    .insert({ user_id: userId, email, status: 'angefragt' })
    .select()
    .single()
  // 23505: Die Zeile gibt es inzwischen. Beim Start prüfen zwei Stellen gleichzeitig, beide wollen anlegen.
  if (error?.code === '23505') return ladeEigenenZugang(userId)
  return { zugang: data as Zugang | null, error }
}

/** Alle Zugänge, neueste Anfrage zuerst. RLS gibt nur Admins mehr als die eigene Zeile. */
export async function ladeAlleZugaenge() {
  const { data, error } = await supabase
    .from('zugang')
    .select('user_id, email, status, angefragt_am, entschieden_am, notiz')
    .order('angefragt_am', { ascending: false })
    .limit(500)
  return { zugaenge: (data ?? []) as Zugang[], error }
}

/**
 * Gibt ein Konto frei oder sperrt es. Nur Admins: Die Policy „zugang admin aendern“ lässt sonst keine Zeile durch.
 * false, wenn nichts geändert wurde.
 */
export async function setzeZugangStatus(userId: string, status: 'freigegeben' | 'gesperrt'): Promise<boolean> {
  const { data, error } = await supabase
    .from('zugang')
    .update({ status, entschieden_am: new Date().toISOString() })
    .eq('user_id', userId)
    .select('user_id')
  return !error && (data?.length ?? 0) > 0
}

export async function binIchAdmin() {
  const email = (await supabase.auth.getUser()).data.user?.email
  if (!email) return { admin: false, error: null }
  const { data, error } = await supabase.from('app_admins').select('email').eq('email', email).maybeSingle()
  // Vergleich case-insensitive: falls die Zeile anders geschrieben ist
  if (data) return { admin: true, error: null }
  const { data: liste, error: listenFehler } = await supabase.from('app_admins').select('email')
  if (listenFehler) return { admin: false, error: listenFehler }
  const admin = (liste ?? []).some((zeile) => zeile.email.toLowerCase() === email.toLowerCase())
  return { admin, error: error }
}

/**
 * Sagt dem Betreiber per Mail Bescheid, dass jemand auf Freigabe wartet.
 * Die Function schickt höchstens eine Mail am Tag je Person. false, wenn die Mail nicht rausging.
 */
export async function meldeAnfrage(): Promise<boolean> {
  const basis = kiBasisUrl()
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!basis || !token) return false
  try {
    const antwort = await fetch(`${basis}/zugang/melden`, { method: 'POST', headers: kiHeader(token), body: '{}' })
    if (!antwort.ok) return false
    const inhalt = (await antwort.json()) as { gemeldet?: boolean }
    return inhalt.gemeldet === true
  } catch {
    return false
  }
}

export type FreigabeAktion = 'freigeben' | 'sperren'

export interface FreigabeAntwort {
  email: string
  status: ZugangStatus
  aktion: FreigabeAktion
  erledigt: boolean
}

/**
 * Link aus der Freigabe-Mail. Ohne `bestaetigt` zeigt die Function nur, um wen es geht.
 * Der Link trägt eine Unterschrift, ein Login braucht es dafür nicht.
 */
export async function entscheideFreigabe(
  link: { u: string; a: string; s: string },
  bestaetigt: boolean,
): Promise<{ daten: FreigabeAntwort; fehler: null } | { daten: null; fehler: string }> {
  const basis = kiBasisUrl()
  if (!basis) return { daten: null, fehler: 'In .env.local fehlt die Adresse der Functions (VITE_KI_BASE_URL).' }
  try {
    const antwort = await fetch(`${basis}/zugang/entscheiden`, {
      method: 'POST',
      headers: kiHeader(import.meta.env.VITE_SUPABASE_ANON_KEY),
      body: JSON.stringify({ ...link, bestaetigt }),
    })
    const inhalt = (await antwort.json().catch(() => null)) as (FreigabeAntwort & { meldung?: string }) | null
    if (!antwort.ok || !inhalt?.email) {
      return { daten: null, fehler: inhalt?.meldung ?? 'Die Function „zugang“ antwortet nicht. Ist sie deployed?' }
    }
    return { daten: inhalt, fehler: null }
  } catch {
    return { daten: null, fehler: 'Keine Verbindung. Bitte Internet prüfen und den Link noch einmal öffnen.' }
  }
}
