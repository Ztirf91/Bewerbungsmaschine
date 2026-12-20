import type { PostgrestError } from '@supabase/supabase-js'
import { PFADE_HINWEIS, spalteFehlt, supabase } from '../lib/supabase'
import type {
  Eindruck,
  FrageArt,
  Geschichte,
  GeschichteEingabe,
  Nachbereitung,
  Uebung,
  UebungAntwort,
  UebungFrage,
  UebungRueckmeldung,
} from '../types'
import { EINDRUCK_WERTE, FRAGE_ARTEN } from '../types'

/** Tabelle geschichten oder die Spalten uebung/nachbereitung fehlen noch (Migration 20261218). */
function migrationFehlt(error: PostgrestError | null): boolean {
  return Boolean(error && (error.code === 'PGRST205' || error.code === '42P01' || spalteFehlt(error)))
}

export function gespraechHinweis(error: PostgrestError | null, fallback: string): string {
  return migrationFehlt(error) ? PFADE_HINWEIS : fallback
}

function text(wert: unknown, max: number): string {
  return typeof wert === 'string' ? wert.trim().slice(0, max) : ''
}

function textListe(wert: unknown, max: number, anzahl: number): string[] {
  if (!Array.isArray(wert)) return []
  return wert.map((eintrag) => text(eintrag, max)).filter(Boolean).slice(0, anzahl)
}

// ---------- Probegespräch ----------

/** Eine Frage aus der KI-Antwort. Was nicht passt, fällt weg, statt die Seite zu sprengen. */
export function alsFrage(wert: unknown): Omit<UebungFrage, 'id'> | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const frage = text(roh.frage, 500)
  if (!frage) return null
  const art = FRAGE_ARTEN.includes(roh.art as FrageArt) ? (roh.art as FrageArt) : 'fachlich'
  return { frage, art, worauf: text(roh.worauf, 600) }
}

export function alsRueckmeldung(wert: unknown): UebungRueckmeldung | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const gut = textListe(roh.gut, 400, 3)
  const fehlt = textListe(roh.fehlt, 400, 3)
  const besser = text(roh.besser, 1500)
  if (fehlt.length === 0 && gut.length === 0 && !besser) return null
  return { gut, fehlt, besser, geschichte: text(roh.geschichte, 120) }
}

/** Liest das gespeicherte Probegespräch. null, wenn es keins gibt oder die Form nicht stimmt. */
export function alsUebung(wert: unknown): Uebung | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  if (!Array.isArray(roh.fragen)) return null
  const fragen = roh.fragen.flatMap((eintrag) => {
    const frage = alsFrage(eintrag)
    const id = text((eintrag as Record<string, unknown> | null)?.id, 60)
    return frage && id ? [{ ...frage, id }] : []
  })
  if (fragen.length === 0) return null
  const antworten: UebungAntwort[] = Array.isArray(roh.antworten)
    ? roh.antworten.flatMap((eintrag) => {
        const e = (typeof eintrag === 'object' && eintrag !== null ? eintrag : {}) as Record<string, unknown>
        const frageId = text(e.frage_id, 60)
        if (!fragen.some((frage) => frage.id === frageId)) return []
        return [{ frage_id: frageId, antwort: text(e.antwort, 4000), rueckmeldung: alsRueckmeldung(e.rueckmeldung), am: text(e.am, 40) }]
      })
    : []
  return { erstellt_am: text(roh.erstellt_am, 40), fragen, antworten }
}

export async function speichereUebung(bewerbungId: string, uebung: Uebung) {
  const { error } = await supabase.from('bewerbungen').update({ uebung }).eq('id', bewerbungId)
  return { error }
}

// ---------- Nachbereitung ----------

export function leereNachbereitung(): Nachbereitung {
  return { am: '', eindruck: '', fragen: '', schwierig: '', gelernt: '' }
}

export function alsNachbereitung(wert: unknown): Nachbereitung {
  if (typeof wert !== 'object' || wert === null) return leereNachbereitung()
  const roh = wert as Record<string, unknown>
  return {
    am: text(roh.am, 40),
    eindruck: EINDRUCK_WERTE.includes(roh.eindruck as Eindruck) ? (roh.eindruck as Eindruck) : '',
    fragen: text(roh.fragen, 2000),
    schwierig: text(roh.schwierig, 2000),
    gelernt: text(roh.gelernt, 2000),
  }
}

export async function speichereNachbereitung(bewerbungId: string, nachbereitung: Nachbereitung) {
  const { error } = await supabase.from('bewerbungen').update({ nachbereitung }).eq('id', bewerbungId)
  return { error }
}

// ---------- Beispielgeschichten ----------

function alsGeschichte(zeile: unknown): Geschichte {
  const roh = zeile as Geschichte
  return { ...roh, themen: textListe(roh.themen, 60, 6) }
}

export function leereGeschichte(): GeschichteEingabe {
  return { titel: '', situation: '', aufgabe: '', handlung: '', ergebnis: '', themen: [] }
}

/** Alle eigenen Geschichten, die zuletzt geänderte zuerst. RLS sorgt dafür, dass nur die eigenen kommen. */
export async function ladeGeschichten() {
  const { data, error } = await supabase.from('geschichten').select('*').order('aktualisiert_am', { ascending: false })
  return { geschichten: (data ?? []).map(alsGeschichte), fehlt: migrationFehlt(error), error }
}

/** Legt eine Geschichte an (id null) oder ändert sie. */
export async function speichereGeschichte(userId: string, id: string | null, eingabe: GeschichteEingabe) {
  const abfrage = id
    ? supabase.from('geschichten').update(eingabe).eq('id', id)
    : supabase.from('geschichten').insert({ ...eingabe, user_id: userId })
  const { data, error } = await abfrage.select('*').single()
  return { geschichte: data ? alsGeschichte(data) : null, error }
}

export async function loescheGeschichte(id: string) {
  const { error } = await supabase.from('geschichten').delete().eq('id', id)
  return { error }
}
