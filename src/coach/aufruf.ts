import type {
  BildAnfrage,
  BildErfolg,
  IdeeEntwurf,
  SitzungAnfrage,
  SitzungErfolg,
  Strecke,
  WeltKarteAnfrage,
  WeltKarteErfolg,
} from '../types'
import { STRECKE_WERTE } from '../types'
import { kiBasisUrl, kiHeader, KI_FEHLT } from '../lib/kiBasis'
import { supabase } from '../lib/supabase'
import { pruefeBildAntwort, pruefeWeltKarte } from './bild'

const ZEITLIMIT_MS = 180_000

export type CoachErgebnis<T> =
  | { art: 'ok'; daten: T }
  | { art: 'eingabe'; meldung: string }
  | { art: 'nicht_angemeldet' }
  | { art: 'fehler'; titel: string; ursache: string; tipp: string }

function istStrecke(wert: unknown): wert is Strecke {
  return typeof wert === 'string' && (STRECKE_WERTE as readonly string[]).includes(wert)
}

function satz(wert: unknown, max: number): string | null {
  if (typeof wert !== 'string') return null
  return wert.trim().slice(0, max)
}

function istEntwurf(wert: unknown): wert is IdeeEntwurf {
  if (typeof wert !== 'object' || wert === null) return false
  const roh = wert as Record<string, unknown>
  const titel = satz(roh.titel, 160)
  const aSatz = satz(roh.a_satz, 800)
  const stern = satz(roh.stern_satz, 800)
  const weil = satz(roh.weil, 800)
  const blick = satz(roh.naechster_blick, 800)
  const welt = satz(roh.welt_satz, 800)
  if (!titel || !aSatz || !stern || !weil || !blick || !welt) return false
  if (!istStrecke(roh.strecke)) return false
  return true
}

/** Drei bis fünf Ideen, sonst ist die Antwort unbrauchbar und wird nicht gespeichert. */
function pruefeSitzung(wert: unknown): SitzungErfolg | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as { welt?: { text?: unknown; offen?: unknown }; ideen?: unknown }
  if (!roh.welt || !satz(roh.welt.text, 2000) || satz(roh.welt.offen, 1200) === null) return null
  if (!Array.isArray(roh.ideen) || roh.ideen.length < 3 || roh.ideen.length > 5) return null
  if (!roh.ideen.every(istEntwurf)) return null
  const daten = wert as SitzungErfolg
  return {
    welt: {
      text: daten.welt.text.trim().slice(0, 2000),
      offen: daten.welt.offen.trim().slice(0, 1200),
    },
    ideen: daten.ideen.map((idee) => ({
      titel: idee.titel.trim().slice(0, 160),
      a_satz: idee.a_satz.trim().slice(0, 800),
      stern_satz: idee.stern_satz.trim().slice(0, 800),
      strecke: idee.strecke,
      weil: idee.weil.trim().slice(0, 800),
      naechster_blick: idee.naechster_blick.trim().slice(0, 800),
      welt_satz: idee.welt_satz.trim().slice(0, 800),
    })),
  }
}

async function leseJson(antwort: Response): Promise<unknown> {
  try {
    return await antwort.json()
  } catch {
    return null
  }
}

interface Workflow<T> {
  pfad: string
  vertrag: string
  /** Was trotz Fehler unverändert bleibt, z. B. „Die Merkliste bleibt stehen.“ */
  bleibt: string
  formFehlt: string
  pruefe: (wert: unknown) => T | null
}

/** Ein Aufruf. Die Function speichert nichts; die App schreibt erst, wenn die Form stimmt. */
async function rufe<T>(workflow: Workflow<T>, anfrage: unknown): Promise<CoachErgebnis<T>> {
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
    antwort = await fetch(`${basisUrl}/${workflow.pfad}`, {
      method: 'POST',
      headers: kiHeader(token),
      body: JSON.stringify(anfrage),
      signal: abbruch.signal,
    })
  } catch (fehler) {
    if (fehler instanceof DOMException && fehler.name === 'AbortError') {
      return {
        art: 'fehler',
        titel: 'Das hat zu lange gedauert.',
        ursache: 'Der KI-Dienst hat nach 3 Minuten noch nicht geantwortet.',
        tipp: `${workflow.bleibt} In ein paar Minuten noch einmal versuchen.`,
      }
    }
    return {
      art: 'fehler',
      titel: 'Der KI-Dienst ist nicht erreichbar.',
      ursache: 'Entweder ist die Internetverbindung weg, oder die Edge Function ist nicht erreichbar bzw. noch nicht deployed.',
      tipp: `Internetverbindung prüfen und es in einer Minute noch einmal versuchen. ${workflow.bleibt}`,
    }
  } finally {
    clearTimeout(timer)
  }

  const inhalt = await leseJson(antwort)

  switch (antwort.status) {
    case 200: {
      const daten = workflow.pruefe(inhalt)
      if (daten) return { art: 'ok', daten }
      return {
        art: 'fehler',
        titel: 'Die Antwort hatte nicht die erwartete Form.',
        ursache: workflow.formFehlt,
        tipp: `Noch einmal versuchen. Wenn es wieder passiert: Edge-Function-Logs prüfen. ${workflow.bleibt}`,
      }
    }
    case 401:
      return { art: 'nicht_angemeldet' }
    case 400: {
      const f = inhalt as { meldung?: string } | null
      return { art: 'eingabe', meldung: f?.meldung ?? 'Dafür braucht es ein paar Sätze zu dem, was du schon kannst.' }
    }
    case 404:
      return {
        art: 'fehler',
        titel: 'Der KI-Dienst kennt diese Adresse nicht.',
        ursache: `Die Function „${workflow.pfad}“ ist vermutlich noch nicht deployed oder die Adresse in .env.local stimmt nicht.`,
        tipp: `Deploy prüfen (supabase/functions/README.md). Vertrag: ${workflow.vertrag}.`,
      }
  }

  return {
    art: 'fehler',
    titel: 'Da ist etwas schiefgegangen.',
    ursache: `Der KI-Dienst hat mit Fehler ${antwort.status} geantwortet.`,
    tipp: `Noch einmal versuchen. ${workflow.bleibt}`,
  }
}

export function schlageVor(anfrage: SitzungAnfrage) {
  return rufe(
    {
      pfad: 'coach/sitzung',
      vertrag: 'n8n/sitzung.md',
      bleibt: 'Die Merkliste bleibt stehen.',
      formFehlt: 'Die KI hat geantwortet, aber ohne drei bis fünf Ideen in der vereinbarten Form.',
      pruefe: pruefeSitzung,
    },
    anfrage,
  )
}

export function fragBild(anfrage: BildAnfrage): Promise<CoachErgebnis<BildErfolg>> {
  return rufe(
    {
      pfad: 'coach/bild',
      vertrag: 'n8n/denkpartner.md',
      bleibt: 'Dein Bild bleibt, wie es war.',
      formFehlt: 'Die KI hat geantwortet, aber ohne Punkte und Frage in der vereinbarten Form.',
      pruefe: (wert) => pruefeBildAntwort(wert, anfrage.modus),
    },
    anfrage,
  )
}

export function fragWeltKarte(anfrage: WeltKarteAnfrage): Promise<CoachErgebnis<WeltKarteErfolg>> {
  return rufe(
    {
      pfad: 'coach/welt-karte',
      vertrag: 'n8n/denkpartner.md',
      bleibt: 'Die bisherige Karte bleibt stehen.',
      formFehlt: 'Die KI hat geantwortet, aber ohne Weltkarte in der vereinbarten Form.',
      pruefe: pruefeWeltKarte,
    },
    anfrage,
  )
}
