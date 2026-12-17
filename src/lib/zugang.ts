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
  return { zugang: data as Zugang | null, error }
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

export async function ladeZugangListe() {
  const { data, error } = await supabase
    .from('zugang')
    .select('*')
    .order('angefragt_am', { ascending: false })
  return { liste: (data ?? []) as Zugang[], error }
}

export async function setzeZugangStatus(userId: string, status: 'freigegeben' | 'gesperrt', notiz?: string) {
  const { data, error } = await supabase
    .from('zugang')
    .update({
      status,
      entschieden_am: new Date().toISOString(),
      ...(notiz !== undefined ? { notiz } : {}),
    })
    .eq('user_id', userId)
    .select()
    .single()
  return { zugang: data as Zugang | null, error }
}
