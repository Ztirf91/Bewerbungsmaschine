/** Basis-URL der KI-Edge-Functions. Früher n8n; VITE_N8N_BASE_URL gilt weiter als Fallback. */
export function kiBasisUrl(): string {
  return (import.meta.env.VITE_KI_BASE_URL || import.meta.env.VITE_N8N_BASE_URL || '').replace(/\/$/, '')
}

export const KI_FEHLT = {
  titel: 'Die App ist nicht fertig eingerichtet.',
  ursache: 'In der Datei .env.local fehlt die Adresse der KI (VITE_KI_BASE_URL).',
  tipp: 'Adresse eintragen (z. B. https://<projekt>.supabase.co/functions/v1) und den Dev-Server neu starten.',
} as const

/** Header für den Aufruf: Login-Token plus Anon-Key (den Gateway von Supabase Edge Functions erwartet). */
export function kiHeader(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
  }
}
