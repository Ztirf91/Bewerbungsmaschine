// Aufrufe an die Edge Function „gespraech“: Fragen fürs Probegespräch, Rückmeldung auf eine Antwort,
// und Hilfe beim Ordnen einer Beispielgeschichte.

import { rufe, type CoachErgebnis } from '../coach/aufruf'
import type { GeschichteEingabe, UebungFrage, UebungRueckmeldung } from '../types'
import { alsFrage, alsRueckmeldung } from './daten'

const VERTRAG = 'supabase/functions/gespraech/index.ts'

function pruefeFragen(wert: unknown): UebungFrage[] | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = (wert as Record<string, unknown>).fragen
  if (!Array.isArray(roh)) return null
  const fragen = roh
    .map(alsFrage)
    .filter((frage): frage is Omit<UebungFrage, 'id'> => frage !== null)
    .slice(0, 9)
    .map((frage) => ({ ...frage, id: crypto.randomUUID() }))
  return fragen.length >= 3 ? fragen : null
}

export type GeschichteEntwurf = GeschichteEingabe & { fehlt: string }

function pruefeGeschichte(wert: unknown): GeschichteEntwurf | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const text = (feld: unknown, max: number) => (typeof feld === 'string' ? feld.trim().slice(0, max) : '')
  const titel = text(roh.titel, 120)
  if (!titel) return null
  return {
    titel,
    situation: text(roh.situation, 1500),
    aufgabe: text(roh.aufgabe, 1500),
    handlung: text(roh.handlung, 2500),
    ergebnis: text(roh.ergebnis, 1500),
    themen: Array.isArray(roh.themen) ? roh.themen.map((thema) => text(thema, 60)).filter(Boolean).slice(0, 6) : [],
    fehlt: text(roh.fehlt, 400),
  }
}

export function holeFragen(bewerbungId: string): Promise<CoachErgebnis<UebungFrage[]>> {
  return rufe(
    {
      pfad: 'gespraech/fragen',
      vertrag: VERTRAG,
      bleibt: 'Ein früheres Probegespräch bleibt stehen.',
      formFehlt: 'Die KI hat geantwortet, aber ohne brauchbare Fragen.',
      pruefe: pruefeFragen,
    },
    { bewerbung_id: bewerbungId },
  )
}

export function holeRueckmeldung(anfrage: {
  bewerbung_id: string
  frage: string
  art: string
  worauf: string
  antwort: string
}): Promise<CoachErgebnis<UebungRueckmeldung>> {
  return rufe(
    {
      pfad: 'gespraech/rueckmeldung',
      vertrag: VERTRAG,
      bleibt: 'Deine Antwort steht noch im Feld.',
      formFehlt: 'Die KI hat geantwortet, aber ohne Rückmeldung in der vereinbarten Form.',
      pruefe: alsRueckmeldung,
    },
    anfrage,
  )
}

/** Holt die fehlende Anzeige einer Bewerbung vom gespeicherten Link und legt sie an der Bewerbung ab. Ohne KI. */
export function holeAnzeigeVomLink(bewerbungId: string): Promise<CoachErgebnis<string>> {
  return rufe(
    {
      pfad: 'bewerbung/anzeige-holen',
      vertrag: 'supabase/functions/bewerbung/index.ts',
      bleibt: 'Du kannst den Text von Hand einfügen.',
      formFehlt: 'Der Dienst hat geantwortet, aber ohne Anzeigentext.',
      pruefe: (wert) => {
        const roh = typeof wert === 'object' && wert !== null ? (wert as Record<string, unknown>).job_text : null
        return typeof roh === 'string' && roh.trim() ? roh.trim() : null
      },
    },
    { bewerbung_id: bewerbungId },
  )
}

export interface Abschrift {
  text: string
  sekunden: number
}

function pruefeAbschrift(wert: unknown): Abschrift | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const text = typeof roh.text === 'string' ? roh.text.trim() : ''
  if (!text) return null
  return { text, sekunden: Math.max(1, Math.round(Number(roh.sekunden) || 0)) }
}

/** Wandelt eine eingesprochene Antwort in Text um. audio ist Base64, typ der MIME-Typ der Aufnahme. */
export function holeAbschrift(anfrage: { audio: string; typ: string; sekunden: number }): Promise<CoachErgebnis<Abschrift>> {
  return rufe(
    {
      pfad: 'gespraech/abschrift',
      vertrag: VERTRAG,
      bleibt: 'Was schon im Feld steht, bleibt. Du kannst deine Antwort auch tippen.',
      formFehlt: 'Der Dienst hat geantwortet, aber ohne Text.',
      pruefe: pruefeAbschrift,
    },
    anfrage,
  )
}

export function ordneGeschichte(notiz: string): Promise<CoachErgebnis<GeschichteEntwurf>> {
  return rufe(
    {
      pfad: 'gespraech/geschichte',
      vertrag: VERTRAG,
      bleibt: 'Deine Erzählung steht noch im Feld.',
      formFehlt: 'Die KI hat geantwortet, aber ohne geordnete Geschichte.',
      pruefe: pruefeGeschichte,
    },
    { notiz },
  )
}
