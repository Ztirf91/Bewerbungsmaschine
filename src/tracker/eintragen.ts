// Bewerbung von Hand eintragen (Edge Function bewerbung/eintragen, ohne KI).

import { kiBasisUrl, kiHeader } from '../lib/kiBasis'
import { supabase } from '../lib/supabase'
import type { BewerbungStatus, FruehereBewerbung, Kanal } from '../types'

export interface Eintrag {
  firma: string
  stelle: string
  ort: string
  job_url: string
  job_text: string
  status: BewerbungStatus
  /** 'YYYY-MM-DD' oder leer */
  beworben_am: string
  bewerbungsfrist: string
  kanal: Kanal | ''
  /** Wert aus <input type="datetime-local"> oder leer */
  interview_termin: string
  notizen: string
  pfad_id: string
}

export type EintragErgebnis =
  | { art: 'ok'; id: string }
  | { art: 'duplikat'; frueher: FruehereBewerbung }
  | { art: 'nicht_angemeldet' }
  | { art: 'fehler'; text: string }

export async function trageBewerbungEin(eintrag: Eintrag, trotzDuplikat: boolean): Promise<EintragErgebnis> {
  const basis = kiBasisUrl()
  if (!basis) return { art: 'fehler', text: 'In .env.local fehlt die Adresse der Functions (VITE_KI_BASE_URL).' }
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { art: 'nicht_angemeldet' }

  let antwort: Response
  try {
    antwort = await fetch(`${basis}/bewerbung/eintragen`, {
      method: 'POST',
      headers: kiHeader(token),
      body: JSON.stringify({
        ...eintrag,
        interview_termin: eintrag.interview_termin ? new Date(eintrag.interview_termin).toISOString() : '',
        trotz_duplikat: trotzDuplikat,
      }),
    })
  } catch {
    return { art: 'fehler', text: 'Keine Verbindung. Bitte Internet prüfen und noch einmal versuchen. Es wurde nichts eingetragen.' }
  }

  const inhalt = (await antwort.json().catch(() => null)) as
    | { bewerbung_id?: string; frueher?: FruehereBewerbung; meldung?: string; status?: string }
    | null
  if (antwort.status === 200 && inhalt?.bewerbung_id) return { art: 'ok', id: inhalt.bewerbung_id }
  if (antwort.status === 409 && inhalt?.frueher) return { art: 'duplikat', frueher: inhalt.frueher }
  if (antwort.status === 401) return { art: 'nicht_angemeldet' }
  if (antwort.status === 404 && inhalt?.status !== 'fehler') {
    return {
      art: 'fehler',
      text: 'Das Eintragen ist noch nicht eingerichtet: Die Function „bewerbung“ muss neu deployed werden (supabase functions deploy bewerbung).',
    }
  }
  return { art: 'fehler', text: inhalt?.meldung ?? 'Das Eintragen hat nicht geklappt. Bitte noch einmal versuchen.' }
}
