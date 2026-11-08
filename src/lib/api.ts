// Aufrufe an n8n (den KI-Motor). Alle Anfragen tragen das Login-Token des Nutzers,
// damit n8n bei Supabase prüfen kann, wer fragt.

import type {
  AbsaetzeAnfrage,
  AbsaetzeErfolg,
  ErstellenAnfrage,
  ErstellenErfolg,
  FruehereBewerbung,
  N8nFehlerCode,
  NeuSchreibenAnfrage,
} from '../types'
import { supabase } from './supabase'

const basisUrl = import.meta.env.VITE_N8N_BASE_URL

/** Wie lange wir höchstens warten. Ein Anschreiben dauert 30–90 s, bei Nachbesserungen auch mehr. */
const ZEITLIMIT_MS = 180_000

/**
 * Jede mögliche Antwort als eigener Fall ("discriminated union").
 * So zwingt TypeScript die Seite, jeden Fall zu behandeln – keiner kann vergessen werden.
 */
export type N8nErgebnis<T> =
  | { art: 'ok'; daten: T }
  | { art: 'duplikat'; frueher: FruehereBewerbung }
  | { art: 'eingabe'; code: N8nFehlerCode | string; meldung: string }
  | { art: 'nicht_angemeldet' }
  | { art: 'fehler'; titel: string; ursache: string; tipp: string }

export type ErstellenErgebnis = N8nErgebnis<ErstellenErfolg>

const istBewerbungsAntwort = (x: unknown): x is ErstellenErfolg =>
  typeof x === 'object' && x !== null && 'bewerbung_id' in x && 'anschreiben' in x
const istAbsatzAntwort = (x: unknown): x is AbsaetzeErfolg =>
  typeof x === 'object' && x !== null && Array.isArray((x as AbsaetzeErfolg).absaetze)

export function erstelleBewerbung(anfrage: ErstellenAnfrage) {
  return rufeN8n('bewerbung/erstellen', anfrage, istBewerbungsAntwort)
}

/** Schreibt das Anschreiben einer bestehenden Bewerbung neu (gleiche Antwortform wie beim Erstellen). */
export function schreibeNeu(anfrage: NeuSchreibenAnfrage) {
  return rufeN8n('bewerbung/neu-schreiben', anfrage, istBewerbungsAntwort)
}

/** Überarbeitet nur die markierten Absätze – ein Aufruf, speichert nichts (die App übernimmt die Texte in den Editor). */
export function schreibeAbsaetzeUm(anfrage: AbsaetzeAnfrage) {
  return rufeN8n('bewerbung/neu-schreiben', anfrage, istAbsatzAntwort)
}

/**
 * Gemeinsamer Aufruf für alle n8n-Webhooks. `istGueltig` prüft, ob die 200-Antwort die erwartete Form hat –
 * so merken wir, wenn n8n mittendrin abgebrochen hat und nur eine leere Antwort schickt.
 */
async function rufeN8n<T>(pfad: string, nutzdaten: unknown, istGueltig: (x: unknown) => x is T): Promise<N8nErgebnis<T>> {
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
      if (istGueltig(inhalt)) return { art: 'ok', daten: inhalt }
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
    case 400:
    case 404: {
      // 404 kann zweierlei heißen: n8n meldet „Bewerbung nicht gefunden“ (mit status: fehler)
      // oder der Workflow selbst ist nicht erreichbar (ohne unser Antwortformat).
      const f = inhalt as { status?: string; code?: string; meldung?: string } | null
      if (antwort.status === 400 || f?.status === 'fehler') {
        return { art: 'eingabe', code: f?.code ?? 'unbekannt', meldung: f?.meldung ?? 'Die Eingabe ist unvollständig.' }
      }

      return {
        art: 'fehler',
        titel: 'Der KI-Dienst kennt diese Adresse nicht.',
        ursache: 'Der n8n-Workflow ist vermutlich ausgeschaltet (nicht veröffentlicht) oder die Adresse in .env.local stimmt nicht.',
        tipp: 'In n8n prüfen, ob die Workflows „Bewerbungsmaschine – API …“ aktiv (veröffentlicht) sind.',
      }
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
