// Merkt sich je Anfrage, wer die KI aufruft. So muss nicht jeder kiJson-Aufruf die Person mitschleppen.
import { AsyncLocalStorage } from 'node:async_hooks'
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

export interface NutzungKontext {
  userId: string
  email: string
  admin: SupabaseClient
  pfad: string
}

export const nutzungSpeicher = new AsyncLocalStorage<NutzungKontext>()

/** Listenpreise in USD je 1 Million Tokens. Unbekannte Modelle zählen Tokens, aber 0 Kosten. */
const PREISE: Record<string, { ein: number; aus: number }> = {
  'gpt-6-luna': { ein: 0.1, aus: 0.5 },
  'gpt-6.1-terra': { ein: 1, aus: 5 },
  'gpt-4.1-mini': { ein: 0.4, aus: 1.6 },
}

export function kostenUsd(modell: string, tokensEin: number, tokensAus: number): number {
  const preis = PREISE[modell]
  if (!preis) return 0
  return (tokensEin * preis.ein + tokensAus * preis.aus) / 1_000_000
}

/** Umwandlung von Sprache in Text: Listenpreis in USD je Minute Aufnahme. */
const PREISE_JE_MINUTE: Record<string, number> = {
  'gpt-transcribe': 0.0045,
}

export function kostenUsdAudio(modell: string, sekunden: number): number {
  return ((PREISE_JE_MINUTE[modell] ?? 0) * sekunden) / 60
}

/**
 * Schreibt eine Zeile. Schlägt das Speichern fehl, läuft der KI-Aufruf trotzdem weiter.
 * kosten: fester Betrag für Aufrufe, die nicht nach Tokens abgerechnet werden (Audio nach Minuten).
 */
export async function merkeNutzung(modell: string, tokensEin: number, tokensAus: number, kosten?: number) {
  const kontext = nutzungSpeicher.getStore()
  if (!kontext) return
  const { error } = await kontext.admin.from('ki_nutzung').insert({
    user_id: kontext.userId,
    email: kontext.email,
    pfad: kontext.pfad,
    modell,
    tokens_ein: tokensEin,
    tokens_aus: tokensAus,
    kosten_usd: kosten ?? kostenUsd(modell, tokensEin, tokensAus),
  })
  if (error) console.error('ki_nutzung', error.message)
}
