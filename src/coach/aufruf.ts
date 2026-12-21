import type {
  BildAnfrage,
  BildErfolg,
  GespraechAnfrage,
  GespraechErfolg,
  IdeeEntwurf,
  KonflikteAnfrage,
  KonflikteErfolg,
  PfadEntscheidung,
  PfadPruefungAnfrage,
  PfadPruefungErfolg,
  PfadVorschlagAnfrage,
  PfadVorschlagErfolg,
  SitzungAnfrage,
  SitzungErfolg,
  StrategieAnfrage,
  Strecke,
  WeltKarteAnfrage,
  WeltKarteErfolg,
  Zukunft,
  ZukunftAnfrage,
} from '../types'
import { PFAD_ENTSCHEIDUNGEN, STRECKE_WERTE } from '../types'
import { kiBasisUrl, kiHeader, KI_FEHLT } from '../lib/kiBasis'
import { supabase } from '../lib/supabase'
import { pruefeBildAntwort, pruefeGespraech, pruefeWeltKarte } from './bild'
import { alsZukunft } from './zukunft'

const ZEITLIMIT_MS = 180_000

/** Titel der Meldung, wenn die Function den Pfad nicht kennt. Seiten erkennen daran „noch nicht deployed“. */
export const NICHT_DEPLOYED = 'Der KI-Dienst kennt diese Adresse nicht.'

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

function etappenAus(wert: unknown): string[] {
  if (!Array.isArray(wert)) return []
  return wert.map((eintrag) => satz(eintrag, 240)).filter((eintrag): eintrag is string => Boolean(eintrag)).slice(0, 7)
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
      etappen: etappenAus(idee.etappen),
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

export interface Workflow<T> {
  pfad: string
  vertrag: string
  /** Was trotz Fehler unverändert bleibt, z. B. „Die Merkliste bleibt stehen.“ */
  bleibt: string
  formFehlt: string
  pruefe: (wert: unknown) => T | null
}

/** Ein Aufruf. Die Function speichert nichts; die App schreibt erst, wenn die Form stimmt. */
export async function rufe<T>(workflow: Workflow<T>, anfrage: unknown): Promise<CoachErgebnis<T>> {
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
    case 404: {
      // Die Function selbst meldet „nicht gefunden“ mit status: 'fehler'. Ohne das ist sie nicht deployed.
      const f = inhalt as { status?: string; meldung?: string } | null
      if (f?.status === 'fehler' && f.meldung) return { art: 'eingabe', meldung: f.meldung }
      return {
        art: 'fehler',
        titel: NICHT_DEPLOYED,
        ursache: `Die Function „${workflow.pfad}“ ist vermutlich noch nicht deployed oder die Adresse in .env.local stimmt nicht.`,
        tipp: `Deploy prüfen (supabase/functions/README.md). Vertrag: ${workflow.vertrag}.`,
      }
    }
  }

  // Hat die Function eine eigene Meldung mitgeschickt (z. B. „Die Jobsuche antwortet nicht“), zeigen wir die.
  const eigene = (inhalt as { meldung?: unknown } | null)?.meldung
  return {
    art: 'fehler',
    titel: 'Da ist etwas schiefgegangen.',
    ursache: typeof eigene === 'string' && eigene ? eigene : `Der Dienst hat mit Fehler ${antwort.status} geantwortet.`,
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

/** Zukunftsprüfung zu einem Ziel: Aufgaben, großes Bild, eigener Vorteil. */
export function fragZukunft(anfrage: ZukunftAnfrage): Promise<CoachErgebnis<Zukunft>> {
  return rufe(
    {
      pfad: 'coach/zukunft',
      vertrag: 'supabase/functions/coach/index.ts',
      bleibt: 'Am Pfad ändert sich nichts.',
      formFehlt: 'Die KI hat geantwortet, aber ohne Aufgabenliste.',
      pruefe: alsZukunft,
    },
    anfrage,
  )
}

// ---------- Pfade ----------

function pruefePfadVorschlag(wert: unknown): PfadVorschlagErfolg | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const hypothese = satz(roh.hypothese, 600)
  const test = satz(roh.test, 600)
  const abbruch = satz(roh.abbruch, 600)
  if (!hypothese || !test || !abbruch) return null
  return { hypothese, test, abbruch }
}

function pruefePfadPruefung(wert: unknown): PfadPruefungErfolg | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const lesart = satz(roh.lesart, 1200)
  const begruendung = satz(roh.begruendung, 900)
  const empfehlung = roh.empfehlung as PfadEntscheidung
  if (!lesart || !begruendung || !PFAD_ENTSCHEIDUNGEN.includes(empfehlung)) return null
  const muster = Array.isArray(roh.muster)
    ? roh.muster.map((eintrag) => satz(eintrag, 300)).filter((eintrag): eintrag is string => Boolean(eintrag)).slice(0, 5)
    : []
  return { lesart, muster, empfehlung, begruendung, naechster_schritt: satz(roh.naechster_schritt, 500) ?? '' }
}

/** Entwurf für Hypothese, Test und Abbruchkriterium. Die Person übernimmt oder ändert ihn, gespeichert wird hier nichts. */
export function fragPfadVorschlag(anfrage: PfadVorschlagAnfrage): Promise<CoachErgebnis<PfadVorschlagErfolg>> {
  return rufe(
    {
      pfad: 'coach/pfad',
      vertrag: 'supabase/functions/coach/index.ts',
      bleibt: 'Deine Eingaben bleiben stehen.',
      formFehlt: 'Die KI hat geantwortet, aber ohne Hypothese, Test und Abbruchkriterium.',
      pruefe: pruefePfadVorschlag,
    },
    anfrage,
  )
}

/** Liest die Rückmeldungen eines Pfads. Die Entscheidung trifft danach die Person. */
export function fragPfadPruefung(anfrage: PfadPruefungAnfrage): Promise<CoachErgebnis<PfadPruefungErfolg>> {
  return rufe(
    {
      pfad: 'coach/pfad-pruefung',
      vertrag: 'supabase/functions/coach/index.ts',
      bleibt: 'Am Pfad ändert sich nichts.',
      formFehlt: 'Die KI hat geantwortet, aber ohne Einschätzung in der vereinbarten Form.',
      pruefe: pruefePfadPruefung,
    },
    anfrage,
  )
}

// ---------- Tiefgang ----------

function pruefeKonflikte(wert: unknown): KonflikteErfolg | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  if (!Array.isArray(roh.konflikte)) return null
  const konflikte = roh.konflikte
    .flatMap((eintrag) => {
      const e = (typeof eintrag === 'object' && eintrag !== null ? eintrag : {}) as Record<string, unknown>
      const a = satz(e.a, 300)
      const b = satz(e.b, 300)
      const warum = satz(e.warum, 400)
      const frage = satz(e.frage, 400)
      return a && b && warum && frage ? [{ a, b, warum, frage }] : []
    })
    .slice(0, 3)
  const hinweis = satz(roh.hinweis, 600) ?? ''
  if (konflikte.length === 0 && !hinweis) return null
  return { konflikte, hinweis }
}

/** Sucht Zielkonflikte in der Rangfolge der Wünsche. Gespeichert wird nichts. */
export function fragKonflikte(anfrage: KonflikteAnfrage): Promise<CoachErgebnis<KonflikteErfolg>> {
  return rufe(
    {
      pfad: 'coach/konflikte',
      vertrag: 'supabase/functions/coach/index.ts',
      bleibt: 'Deine Rangfolge bleibt, wie sie ist.',
      formFehlt: 'Die KI hat geantwortet, aber ohne Zielkonflikte in der vereinbarten Form.',
      pruefe: pruefeKonflikte,
    },
    anfrage,
  )
}

// ---------- Offenes Gespräch ----------

/** Eine Nachricht an den Coach. Die Antwort bringt neue Punkte fürs Bild und den fortgeschriebenen Merkzettel mit. */
export function fragCoach(anfrage: GespraechAnfrage): Promise<CoachErgebnis<GespraechErfolg>> {
  return rufe(
    {
      pfad: 'coach/gespraech',
      vertrag: 'supabase/functions/coach/index.ts',
      bleibt: 'Deine Nachricht steht noch im Feld, das bisherige Gespräch bleibt.',
      formFehlt: 'Die KI hat geantwortet, aber nicht in der vereinbarten Form.',
      pruefe: pruefeGespraech,
    },
    anfrage,
  )
}

// ---------- Strategie ----------

function pruefeStrategie(wert: unknown): string[] | null {
  if (typeof wert !== 'object' || wert === null) return null
  const etappen = etappenAus((wert as Record<string, unknown>).etappen)
  return etappen.length >= 2 ? etappen : null
}

/** Etappen von Punkt A zum Stern. Gespeichert wird erst, wenn die Person sie übernimmt. */
export function fragStrategie(anfrage: StrategieAnfrage): Promise<CoachErgebnis<string[]>> {
  return rufe(
    {
      pfad: 'coach/strategie',
      vertrag: 'supabase/functions/coach/index.ts',
      bleibt: 'Deine bisherigen Etappen bleiben stehen.',
      formFehlt: 'Die KI hat geantwortet, aber ohne Etappen.',
      pruefe: pruefeStrategie,
    },
    anfrage,
  )
}
