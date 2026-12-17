// Der einzige Ort, an dem die KI aufgerufen wird. Der Schlüssel liegt als Secret bei Supabase, nie im Browser.

const MODELL = Deno.env.get('OPENAI_MODEL') ?? 'gpt-4.1-mini'

/**
 * Ein Aufruf mit JSON-Antwort. Keine Temperatur und kein Token-Limit:
 * Neuere Modelle lehnen beides teils ab, die Kreativität steht deshalb im Prompt.
 */
export async function kiJson(system: string, eingabe: unknown, zeitlimitMs = 70_000): Promise<Record<string, unknown>> {
  const schluessel = Deno.env.get('OPENAI_API_KEY')
  if (!schluessel) throw new Error('Secret OPENAI_API_KEY fehlt')

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${schluessel}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODELL,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: typeof eingabe === 'string' ? eingabe : JSON.stringify(eingabe) },
      ],
    }),
    signal: AbortSignal.timeout(zeitlimitMs),
  })
  if (!res.ok) throw new Error(`OpenAI antwortet mit ${res.status}`)

  const daten = await res.json()
  const inhalt = daten?.choices?.[0]?.message?.content
  if (typeof inhalt !== 'string') throw new Error('OpenAI-Antwort ohne Inhalt')
  const json: unknown = JSON.parse(inhalt)
  if (typeof json !== 'object' || json === null || Array.isArray(json)) throw new Error('OpenAI-Antwort ist kein JSON-Objekt')
  return json as Record<string, unknown>
}
