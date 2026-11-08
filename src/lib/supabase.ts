import { createClient } from '@supabase/supabase-js'
import type { Profil, ProfilEingabe } from '../types'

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
