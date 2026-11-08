// Aufrufe an n8n (den KI-Motor). Alle Anfragen tragen das Login-Token des Nutzers,
// damit n8n bei Supabase prüfen kann, wer fragt.

import type { ErstellenAnfrage, ErstellenErfolg, FruehereBewerbung, N8nFehlerCode } from '../types'
import { supabase } from './supabase'

const basisUrl = import.meta.env.VITE_N8N_BASE_URL

/** Wie lange wir höchstens warten. Ein Anschreiben dauert 30–90 s, bei Nachbesserungen auch mehr. */
const ZEITLIMIT_MS = 180_000

/**
 * Jede mögliche Antwort als eigener Fall ("discriminated union").
 * So zwingt TypeScript die Seite, jeden Fall zu behandeln – keiner kann vergessen werden.
 */
export type ErstellenErgebnis =
  | { art: 'ok'; daten: ErstellenErfolg }
  | { art: 'duplikat'; frueher: FruehereBewerbung }
  | { art: 'eingabe'; code: N8nFehlerCode | string; meldung: string }
  | { art: 'nicht_angemeldet' }
  | { art: 'fehler'; titel: string; ursache: string; tipp: string }

export function erstelleBewerbung(anfrage: ErstellenAnfrage) {
  return rufeN8n<ErstellenErfolg>('bewerbung/erstellen', anfrage)
}

async function rufeN8n<T extends ErstellenErfolg>(pfad: string, nutzdaten: unknown): Promise<ErstellenErgebnis> {
  if (!basisUrl) {
    return {
      art: 'fehler',
      titel: 'Die App ist nicht fertig eingerichtet.',
      ursache: 'In der Datei .env.local fehlt die Adresse von n8n (VITE_N8N_BASE_URL).',
      tipp: 'Adresse eintragen und den Dev-Server neu starten.',
    }
  }

  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { art: 'nicht_angemeldet' }

  const abbruch = new AbortController()
  const timer = setTimeout(() => abbruch.abort(), ZEITLIMIT_MS)

  let antwort: Response
  try {
    antwort = await fetch(`${basisUrl}/${pfad}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(nutzdaten),
      signal: abbruch.signal,
    })
  } catch (fehler) {
    if (fehler instanceof DOMException && fehler.name === 'AbortError') {
      return {
        art: 'fehler',
        titel: 'Das hat zu lange gedauert.',
        ursache: 'Der KI-Dienst hat nach 3 Minuten noch nicht geantwortet. Vermutlich ist er gerade überlastet.',
        tipp: 'Schau im Tracker nach, ob der Entwurf trotzdem angekommen ist. Sonst in ein paar Minuten noch einmal versuchen.',
      }
    }
    return {
      art: 'fehler',
      titel: 'Der KI-Dienst ist nicht erreichbar.',
      ursache:
        'Entweder ist deine Internetverbindung weg, oder der n8n-Server ist gerade nicht erreichbar bzw. der Workflow ist ausgeschaltet.',
      tipp: 'Internetverbindung prüfen und es in einer Minute noch einmal versuchen.',
    }
  } finally {
    clearTimeout(timer)
  }

  const inhalt = await leseJson(antwort)

  switch (antwort.status) {
    case 200:
      if (inhalt && typeof inhalt === 'object' && 'bewerbung_id' in inhalt) {
        return { art: 'ok', daten: inhalt as T }
      }
      return {
        art: 'fehler',
        titel: 'Beim Schreiben ist ein Schritt fehlgeschlagen.',
        ursache:
          'n8n hat abgebrochen, bevor ein Entwurf gespeichert wurde. Meist liegt es am KI-Zugang (OpenAI-Schlüssel ohne Guthaben oder ohne Zugriff auf das Modell) oder an einer kurzen Störung.',
        tipp: 'Noch einmal versuchen. Wenn es wieder passiert: in n8n unter „Executions“ nachsehen, welcher Schritt rot ist.',
      }
    case 401:
      return { art: 'nicht_angemeldet' }
    case 409: {
      const frueher = (inhalt as { frueher?: FruehereBewerbung } | null)?.frueher
      if (frueher) return { art: 'duplikat', frueher }
      break
    }
    case 400: {
      const f = inhalt as { code?: string; meldung?: string } | null
      return { art: 'eingabe', code: f?.code ?? 'unbekannt', meldung: f?.meldung ?? 'Die Eingabe ist unvollständig.' }
    }
    case 404:
      return {
        art: 'fehler',
        titel: 'Der KI-Dienst kennt diese Adresse nicht.',
        ursache: 'Der n8n-Workflow ist vermutlich ausgeschaltet (nicht veröffentlicht) oder die Adresse in .env.local stimmt nicht.',
        tipp: 'In n8n prüfen, ob der Workflow „Bewerbungsmaschine – API: erstellen“ aktiv ist.',
      }
  }

  return {
    art: 'fehler',
    titel: 'Beim Schreiben ist etwas schiefgegangen.',
    ursache: `Der KI-Dienst hat mit Fehler ${antwort.status} geantwortet. Häufigste Ursache: Die OpenAI-Anfrage ist fehlgeschlagen (Guthaben leer, Zeitüberschreitung oder Störung).`,
    tipp: 'Noch einmal versuchen. Wenn es wieder passiert: in n8n unter „Executions“ nachsehen, welcher Schritt rot ist.',
  }
}

/** Liest JSON, ohne bei leerer oder kaputter Antwort abzustürzen. */
async function leseJson(antwort: Response): Promise<unknown> {
  try {
    return await antwort.json()
  } catch {
    return null
  }
}
