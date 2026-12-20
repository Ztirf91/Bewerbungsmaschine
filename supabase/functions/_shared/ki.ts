// Der einzige Ort, an dem die KI aufgerufen wird. Der Schlüssel liegt als Secret bei Supabase, nie im Browser.
// gpt-4.1-mini geht am 14. Januar 2027 vom Netz. Standard ist deshalb gpt-6-luna.
// Das Anschreiben nutzt gpt-6.1-terra, weil dort der Ton sitzen muss.

import { merkeNutzung } from './nutzung.ts'

const MODELL = Deno.env.get('OPENAI_MODEL') ?? 'gpt-6-luna'
const MODELL_ANSCHREIBEN = Deno.env.get('OPENAI_MODEL_ANSCHREIBEN') ?? 'gpt-6.1-terra'

/** Modell für den Brief und einzelne Absätze. Analyse und der Rest bleiben beim günstigeren Standard. */
export function modellAnschreiben(): string {
  return MODELL_ANSCHREIBEN
}

/** GPT-5/6 denken sonst mit Default „medium“ und rechnen die Denk-Tokens als Ausgabe ab. */
function reasoningAus(modell: string): boolean {
  return /^(gpt-5|gpt-6|o\d)/i.test(modell)
}

/**
 * Ein Aufruf mit JSON-Antwort. Keine Temperatur und kein Token-Limit:
 * Neuere Modelle lehnen beides teils ab, die Kreativität steht deshalb im Prompt.
 */
export async function kiJson(
  system: string,
  eingabe: unknown,
  zeitlimitMs = 70_000,
  modell = MODELL,
): Promise<Record<string, unknown>> {
  const schluessel = Deno.env.get('OPENAI_API_KEY')
  if (!schluessel) throw new Error('Secret OPENAI_API_KEY fehlt')

  const body: Record<string, unknown> = {
    model: modell,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: typeof eingabe === 'string' ? eingabe : JSON.stringify(eingabe) },
    ],
  }
  if (reasoningAus(modell)) body.reasoning_effort = 'none'

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${schluessel}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(zeitlimitMs),
  })
  if (!res.ok) {
    let extra = ''
    try {
      const fehler = await res.json()
      if (typeof fehler?.error?.message === 'string') extra = `: ${fehler.error.message}`
    } catch {
      // Ohne lesbare Fehlermeldung bleibt der Status.
    }
    throw new Error(`OpenAI antwortet mit ${res.status}${extra}`)
  }

  const daten = await res.json()
  const tokensEin = Number(daten?.usage?.prompt_tokens) || 0
  const tokensAus = Number(daten?.usage?.completion_tokens) || 0
  await merkeNutzung(modell, tokensEin, tokensAus)

  const inhalt = daten?.choices?.[0]?.message?.content
  if (typeof inhalt !== 'string') throw new Error('OpenAI-Antwort ohne Inhalt')
  const json: unknown = JSON.parse(inhalt)
  if (typeof json !== 'object' || json === null || Array.isArray(json)) throw new Error('OpenAI-Antwort ist kein JSON-Objekt')
  return json as Record<string, unknown>
}
