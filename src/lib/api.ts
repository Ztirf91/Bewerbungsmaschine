// Aufrufe an die KI (Supabase Edge Functions). Alle Anfragen tragen das Login-Token,
// damit die Function prüfen kann, wer fragt.

import type {
  AbsaetzeAnfrage,
  AbsaetzeErfolg,
  ErstellenAnfrage,
  ErstellenErfolg,
  FruehereBewerbung,
  N8nFehlerCode,
  NeuSchreibenAnfrage,
} from '../types'
import { SCHREIBREGEL } from './anschreiben'
import { kiBasisUrl, kiHeader, KI_FEHLT } from './kiBasis'
import { supabase } from './supabase'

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

function mitRegel(text: string | undefined): string {
  const eigen = text?.trim()
  return eigen ? `${eigen}\n\n${SCHREIBREGEL}` : SCHREIBREGEL
}

export function erstelleBewerbung(anfrage: ErstellenAnfrage) {
  return rufeKi(
    'bewerbung/erstellen',
    // hinweise_roh: die Wünsche ohne angehängte Schreibregel, zum Aufheben bis zum Schreiben.
    { ...anfrage, hinweise: mitRegel(anfrage.hinweise), hinweise_roh: anfrage.hinweise ?? '' },
    istBewerbungsAntwort,
  )
}

/** Schreibt das Anschreiben einer bestehenden Bewerbung neu (gleiche Antwortform wie beim Erstellen). */
export function schreibeNeu(anfrage: NeuSchreibenAnfrage) {
  return rufeKi(
    'bewerbung/neu-schreiben',
    { ...anfrage, wuensche: mitRegel(anfrage.wuensche) },
    istBewerbungsAntwort,
  )
}

/** Überarbeitet nur die markierten Absätze – ein Aufruf, speichert nichts (die App übernimmt die Texte in den Editor). */
export function schreibeAbsaetzeUm(anfrage: AbsaetzeAnfrage) {
  return rufeKi(
    'bewerbung/neu-schreiben',
    {
      ...anfrage,
      aenderungen: anfrage.aenderungen.map((aenderung) => ({ ...aenderung, wunsch: mitRegel(aenderung.wunsch) })),
    },
    istAbsatzAntwort,
  )
}

/**
 * Gemeinsamer Aufruf für alle KI-Webhooks. `istGueltig` prüft, ob die 200-Antwort die erwartete Form hat –
 * so merken wir, wenn die Function mittendrin abgebrochen hat und nur eine leere Antwort schickt.
 */
async function rufeKi<T>(pfad: string, nutzdaten: unknown, istGueltig: (x: unknown) => x is T): Promise<N8nErgebnis<T>> {
  const basisUrl = kiBasisUrl()
  if (!basisUrl) {
    return { art: 'fehler', ...KI_FEHLT }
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
      headers: kiHeader(token),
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
        'Entweder ist deine Internetverbindung weg, oder die Edge Function ist nicht erreichbar bzw. noch nicht deployed.',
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
          'Die KI hat abgebrochen, bevor ein Entwurf gespeichert wurde. Meist liegt es am OpenAI-Schlüssel (kein Guthaben oder kein Zugriff auf das Modell) oder an einer kurzen Störung.',
        tipp: 'Noch einmal versuchen. Wenn es wieder passiert: im Supabase-Dashboard unter Edge Functions → Logs nachsehen.',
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
      // 404 kann zweierlei heißen: Function meldet „Bewerbung nicht gefunden“ (mit status: fehler)
      // oder die Function selbst ist nicht deployed (ohne unser Antwortformat).
      const f = inhalt as { status?: string; code?: string; meldung?: string } | null
      if (antwort.status === 400 || f?.status === 'fehler') {
        return { art: 'eingabe', code: f?.code ?? 'unbekannt', meldung: f?.meldung ?? 'Die Eingabe ist unvollständig.' }
      }

      return {
        art: 'fehler',
        titel: 'Der KI-Dienst kennt diese Adresse nicht.',
        ursache: 'Die Edge Function ist vermutlich noch nicht deployed oder die Adresse in .env.local stimmt nicht.',
        tipp: 'Prüfen, ob bewerbung, lebenslauf und coach deployed sind (siehe supabase/functions/README.md).',
      }
    }
  }

  return {
    art: 'fehler',
    titel: 'Beim Schreiben ist etwas schiefgegangen.',
    ursache: `Der KI-Dienst hat mit Fehler ${antwort.status} geantwortet. Häufigste Ursache: Die OpenAI-Anfrage ist fehlgeschlagen (Guthaben leer, Zeitüberschreitung oder Störung).`,
    tipp: 'Noch einmal versuchen. Wenn es wieder passiert: im Supabase-Dashboard unter Edge Functions → Logs nachsehen.',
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
