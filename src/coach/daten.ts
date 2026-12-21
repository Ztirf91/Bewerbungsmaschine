import type { PostgrestError } from '@supabase/supabase-js'
import type {
  BildStand,
  CoachGespraech,
  CoachNachricht,
  DuEingabe,
  DuStand,
  Etappe,
  Idee,
  IdeeAenderung,
  IdeeEntwurf,
  PfadAenderung,
  PfadEntscheidung,
  PfadPruefung,
  WeltKarte,
  WeltStand,
  ZielVorschlag,
  Zukunft,
} from '../types'
import { ETAPPEN_MAX, PFAD_ENTSCHEIDUNGEN, RAHMEN } from '../types'
import { PFADE_HINWEIS, spalteFehlt, supabase } from '../lib/supabase'
import { alsBildStand, alsWeltKarte, alsZielVorschlag } from './bild'
import { alsDuEingabe } from './du'
import { alsZukunft } from './zukunft'

/** true, wenn die Coach-Tabellen in Supabase noch nicht angelegt sind. */
export function tabelleFehlt(error: PostgrestError | null): boolean {
  if (!error) return false
  return error.code === 'PGRST205' || error.code === '42P01' || error.message.includes('coach_')
}

const TABELLEN_HINWEIS =
  'Die Tabellen für den Karrierecoach sind noch nicht angelegt. Bitte die Datei supabase/migrations/20261115_coach.sql im Supabase-SQL-Editor ausführen und die Seite neu laden.'

export const DENKPARTNER_HINWEIS =
  'Für die KI als Denkpartner fehlt noch ein Teil der Datenbank. Bitte die Datei supabase/migrations/20261215_coach_denkpartner.sql im Supabase-SQL-Editor ausführen und die Seite neu laden.'

/** true, wenn die Migration 20261215 fehlt: Tabelle coach_bild oder Spalte welt_karte gibt es nicht. */
export function denkpartnerFehlt(error: PostgrestError | null): boolean {
  if (!error) return false
  return error.code === 'PGRST204' || error.message.includes('coach_bild') || error.message.includes('welt_karte')
}

export function speicherHinweis(error: PostgrestError | null, fallback: string): string {
  if (pfadLimit(error)) return 'Mehr Pfade gehen nicht gleichzeitig. Beende zuerst einen, dann ist wieder Platz.'
  if (pfadSpalteFehlt(error)) return PFADE_HINWEIS
  if (denkpartnerFehlt(error)) return DENKPARTNER_HINWEIS
  if (tabelleFehlt(error)) return TABELLEN_HINWEIS
  return fallback
}

// ---------- Du ----------

interface DuZeile {
  id: string
  user_id: string
  erstellt_am: string
  rahmen: string
  eingabe: unknown
}

function zuStand(zeile: DuZeile): DuStand {
  return { ...zeile, eingabe: alsDuEingabe(zeile.eingabe) }
}

/** Neueste Stände zuerst, höchstens 20. Ältere bleiben in der Datenbank, werden hier nur nicht gelistet. */
export async function ladeDuStaende(userId: string) {
  const { data, error } = await supabase
    .from('coach_du')
    .select('id, user_id, erstellt_am, rahmen, eingabe')
    .eq('user_id', userId)
    .order('erstellt_am', { ascending: false })
    .limit(20)
  const staende = ((data ?? []) as DuZeile[]).map(zuStand)
  return { staende, error }
}

/** Legt einen neuen Stand an. Der vorherige bleibt und kann später wieder geöffnet werden. */
export async function speichereDu(userId: string, eingabe: DuEingabe) {
  const { data, error } = await supabase
    .from('coach_du')
    .insert({ user_id: userId, rahmen: RAHMEN, eingabe })
    .select('id, user_id, erstellt_am, rahmen, eingabe')
    .single()
  return { stand: data ? zuStand(data as DuZeile) : null, error }
}

// ---------- Welt ----------

export async function ladeWelt(userId: string) {
  const { data, error } = await supabase.from('coach_welt').select('*').eq('user_id', userId).maybeSingle()
  return { welt: data as WeltStand | null, error }
}

export async function speichereWelt(userId: string, welt: Pick<WeltStand, 'notizen' | 'text' | 'offen'>) {
  const { data, error } = await supabase
    .from('coach_welt')
    .upsert({ user_id: userId, notizen: welt.notizen, text: welt.text, offen: welt.offen }, { onConflict: 'user_id' })
    .select('*')
    .single()
  return { welt: data as WeltStand | null, error }
}

// ---------- Bild von dir ----------

export async function ladeBild(userId: string) {
  const { data, error } = await supabase
    .from('coach_bild')
    .select('aktualisiert_am, punkte, gespraech, frage')
    .eq('user_id', userId)
    .maybeSingle()
  return { bild: alsBildStand(data), error }
}

export async function speichereBild(userId: string, bild: Pick<BildStand, 'punkte' | 'gespraech' | 'frage'>) {
  const { data, error } = await supabase
    .from('coach_bild')
    .upsert({ user_id: userId, punkte: bild.punkte, gespraech: bild.gespraech, frage: bild.frage }, { onConflict: 'user_id' })
    .select('aktualisiert_am, punkte, gespraech, frage')
    .single()
  return { bild: data ? alsBildStand(data) : null, error }
}

// ---------- Ideen ----------

export async function speichereWeltKarte(id: string, karte: WeltKarte) {
  const { data, error } = await supabase.from('coach_ideen').update({ welt_karte: karte }).eq('id', id).select('*').single()
  return { idee: data ? alsIdee(data) : null, error }
}

/** true, wenn der Trigger aus der Migration 20261218 einen vierten Pfad abgelehnt hat. */
function pfadLimit(error: PostgrestError | null): boolean {
  return Boolean(error && error.message.includes('pfad_limit'))
}

/** true, wenn die Pfad-Spalten in coach_ideen noch fehlen (Migration 20261218). */
function pfadSpalteFehlt(error: PostgrestError | null): boolean {
  if (!error || !spalteFehlt(error)) return false
  return /pfad_|hypothese|abbruch|pruefen_am|pruefungen|suchbegriffe|etappen|profiltext|'test'/.test(error.message)
}

function alsPruefungen(wert: unknown): PfadPruefung[] {
  if (!Array.isArray(wert)) return []
  return wert.flatMap((eintrag) => {
    const roh = (typeof eintrag === 'object' && eintrag !== null ? eintrag : {}) as Record<string, unknown>
    const entscheidung = roh.entscheidung as PfadEntscheidung
    if (typeof roh.am !== 'string' || !PFAD_ENTSCHEIDUNGEN.includes(entscheidung)) return []
    return [{ am: roh.am, entscheidung, notiz: typeof roh.notiz === 'string' ? roh.notiz : '' }]
  })
}

function alsEtappen(wert: unknown): Etappe[] {
  if (!Array.isArray(wert)) return []
  return wert
    .flatMap((eintrag) => {
      const roh = (typeof eintrag === 'object' && eintrag !== null ? eintrag : {}) as Record<string, unknown>
      const inhalt = typeof roh.text === 'string' ? roh.text.trim().slice(0, 240) : ''
      if (!inhalt) return []
      return [{ id: typeof roh.id === 'string' && roh.id ? roh.id : crypto.randomUUID(), text: inhalt, erledigt: roh.erledigt === true }]
    })
    .slice(0, ETAPPEN_MAX)
}

/** Macht aus den Sätzen der KI Etappen, die sich abhaken lassen. */
export function neueEtappen(texte: string[]): Etappe[] {
  return texte
    .map((inhalt) => inhalt.trim().slice(0, 240))
    .filter(Boolean)
    .slice(0, ETAPPEN_MAX)
    .map((inhalt) => ({ id: crypto.randomUUID(), text: inhalt, erledigt: false }))
}

function alsTextListe(wert: unknown, anzahl: number): string[] {
  if (!Array.isArray(wert)) return []
  return wert
    .filter((eintrag): eintrag is string => typeof eintrag === 'string')
    .map((eintrag) => eintrag.trim())
    .filter(Boolean)
    .slice(0, anzahl)
}

/** Vor der Migration 20261218 fehlen die Pfad-Spalten. Dann gelten leere Werte, statt die Seite zu sprengen. */
function alsIdee(zeile: unknown): Idee {
  const idee = zeile as Idee
  return {
    ...idee,
    welt_karte: alsWeltKarte(idee.welt_karte),
    pfad_seit: typeof idee.pfad_seit === 'string' ? idee.pfad_seit : null,
    pfad_haupt: idee.pfad_haupt === true,
    hypothese: idee.hypothese ?? '',
    test: idee.test ?? '',
    abbruch: idee.abbruch ?? '',
    pruefen_am: typeof idee.pruefen_am === 'string' ? idee.pruefen_am : null,
    pruefungen: alsPruefungen(idee.pruefungen),
    suchbegriffe: alsTextListe(idee.suchbegriffe, 8),
    etappen: alsEtappen(idee.etappen),
    profiltext: typeof idee.profiltext === 'string' ? idee.profiltext : '',
    zukunft: alsZukunft(idee.zukunft),
  }
}

/** Speichert die Zukunftsprüfung am Ziel. Fehlt die Spalte noch, meldet der Aufrufer das der Person. */
export async function speichereZukunft(id: string, zukunft: Zukunft) {
  const { error } = await supabase.from('coach_ideen').update({ zukunft }).eq('id', id)
  return { error }
}

export async function ladeIdeen(userId: string) {
  const { data, error } = await supabase
    .from('coach_ideen')
    .select('*')
    .eq('user_id', userId)
    .order('aktualisiert_am', { ascending: false })
  return { ideen: (data ?? []).map(alsIdee), error }
}

/**
 * Neue Vorschläge kommen dazu, danach werden nur die alten Vorschläge gelöscht.
 * Ideen auf der Merkliste (`erforschen`) und zurückgestellte Karten bleiben stehen.
 * Schlägt das Einfügen fehl, wird nichts gelöscht.
 */
export async function ersetzeVorschlaege(userId: string, entwuerfe: IdeeEntwurf[]) {
  const { data: alte, error: leseFehler } = await supabase
    .from('coach_ideen')
    .select('id')
    .eq('user_id', userId)
    .eq('status', 'vorschlag')
  if (leseFehler) return { ideen: null, alteGeblieben: false, error: leseFehler }

  const zeilen = entwuerfe.map((entwurf) => ({
    user_id: userId,
    rahmen: RAHMEN,
    status: 'vorschlag' as const,
    titel: entwurf.titel,
    a_satz: entwurf.a_satz,
    stern_satz: entwurf.stern_satz,
    strecke: entwurf.strecke,
    weil: entwurf.weil,
    naechster_blick: entwurf.naechster_blick,
    welt_satz: entwurf.welt_satz,
  }))

  // Erst mit Etappen. Fehlt die Spalte noch (Migration 20261218_ziele_strategie.sql), dann ohne.
  const mitEtappen = zeilen.map((zeile, index) => ({ ...zeile, etappen: neueEtappen(entwuerfe[index]!.etappen ?? []) }))
  let { error: insertFehler } = await supabase.from('coach_ideen').insert(mitEtappen)
  if (spalteFehlt(insertFehler)) ({ error: insertFehler } = await supabase.from('coach_ideen').insert(zeilen))
  if (insertFehler) return { ideen: null, alteGeblieben: false, error: insertFehler }

  const alteIds = ((alte ?? []) as { id: string }[]).map((zeile) => zeile.id)
  let alteGeblieben = false
  if (alteIds.length > 0) {
    const { error: loeschFehler } = await supabase.from('coach_ideen').delete().eq('user_id', userId).in('id', alteIds)
    alteGeblieben = Boolean(loeschFehler)
  }

  const geladen = await ladeIdeen(userId)
  return { ideen: geladen.ideen, alteGeblieben, error: geladen.error }
}

export async function aktualisiereIdee(id: string, aenderung: IdeeAenderung) {
  const { data, error } = await supabase
    .from('coach_ideen')
    .update({
      status: aenderung.status,
      stern_satz: aenderung.stern_satz,
      strecke: aenderung.strecke,
      naechster_blick: aenderung.naechster_blick,
    })
    .eq('id', id)
    .select('*')
    .single()
  return { idee: data ? alsIdee(data) : null, error }
}

// ---------- Pfade ----------
// Ein Pfad ist ein Ziel aus dem Zielpool, auf das sich die Person festgelegt hat. Höchstens drei (Trigger in der Datenbank).

async function aenderePfad(id: string, werte: Record<string, unknown>) {
  const { data, error } = await supabase.from('coach_ideen').update(werte).eq('id', id).select('*').single()
  return { idee: data ? alsIdee(data) : null, error }
}

/** Legt ein Ziel als Pfad fest. Das Prüfdatum bleibt stehen, wenn schon eins eingetragen ist. */
export function legePfadFest(idee: Idee, pruefenAm: string) {
  return aenderePfad(idee.id, { pfad_seit: new Date().toISOString(), pruefen_am: idee.pruefen_am ?? pruefenAm })
}

/** Nimmt den Pfad zurück. Das Ziel bleibt im Zielpool, Hypothese und Prüfungen bleiben erhalten. */
export function loesePfad(id: string) {
  return aenderePfad(id, { pfad_seit: null, pfad_haupt: false })
}

export function aktualisierePfad(id: string, aenderung: PfadAenderung) {
  return aenderePfad(id, aenderung)
}

/** Es gibt höchstens einen Hauptpfad. Deshalb wird der bisherige zuerst zurückgenommen. */
export async function setzeHauptpfad(userId: string, id: string) {
  const { error } = await supabase
    .from('coach_ideen')
    .update({ pfad_haupt: false })
    .eq('user_id', userId)
    .eq('pfad_haupt', true)
    .neq('id', id)
  if (error) return { idee: null, error }
  return aenderePfad(id, { pfad_haupt: true })
}

/**
 * Hält eine Pfad-Prüfung fest. „beenden“ stellt das Ziel zurück, damit ist es kein Pfad mehr.
 * Sonst rückt das Prüfdatum weiter.
 */
export function speicherePruefung(idee: Idee, pruefung: PfadPruefung, naechstesDatum: string) {
  const pruefungen = [...idee.pruefungen, pruefung].slice(-20)
  if (pruefung.entscheidung === 'beenden') {
    return aenderePfad(idee.id, { pruefungen, status: 'zurueckgestellt', pruefen_am: null })
  }
  return aenderePfad(idee.id, { pruefungen, pruefen_am: naechstesDatum })
}

/** Die festgelegten Pfade für Tracker, Bewerbung und Stellensuche. Leer, solange die Migration 20261218 fehlt. */
export async function ladePfade() {
  const { data, error } = await supabase
    .from('coach_ideen')
    .select('*')
    .not('pfad_seit', 'is', null)
    .order('pfad_seit', { ascending: true })
  if (error) return { pfade: [] as Idee[], error: spalteFehlt(error) ? null : error }
  return { pfade: sortierePfade((data ?? []).map(alsIdee)), error: null }
}

/** Hauptpfad zuerst, danach in der Reihenfolge, in der sie festgelegt wurden. */
export function sortierePfade(pfade: Idee[]): Idee[] {
  return [...pfade].sort((a, b) => {
    if (a.pfad_haupt !== b.pfad_haupt) return a.pfad_haupt ? -1 : 1
    return (a.pfad_seit ?? '').localeCompare(b.pfad_seit ?? '')
  })
}

// ---------- Offenes Gespräch mit dem Coach ----------

/** So viele Nachrichten bleiben gespeichert. Was davor war, steht verdichtet im Merkzettel. */
export const VERLAUF_MAX = 40
export const MERKZETTEL_MAX = 6000

export const GESPRAECH_HINWEIS =
  'Für das Gespräch mit dem Coach fehlt noch ein Teil der Datenbank. Bitte die Datei supabase/migrations/20261218_coach_gespraech.sql im Supabase-SQL-Editor ausführen und die Seite neu laden.'

export function leeresGespraech(): CoachGespraech {
  return { aktualisiert_am: null, verlauf: [], merkzettel: '' }
}

function alsGespraech(zeile: { aktualisiert_am?: unknown; verlauf?: unknown; merkzettel?: unknown } | null): CoachGespraech {
  if (!zeile) return leeresGespraech()
  const verlauf: CoachNachricht[] = Array.isArray(zeile.verlauf)
    ? zeile.verlauf.flatMap((eintrag) => {
        const roh = (typeof eintrag === 'object' && eintrag !== null ? eintrag : {}) as Record<string, unknown>
        if ((roh.rolle !== 'du' && roh.rolle !== 'coach') || typeof roh.text !== 'string' || !roh.text.trim()) return []
        const nachricht: CoachNachricht = { rolle: roh.rolle, text: roh.text, am: typeof roh.am === 'string' ? roh.am : '' }
        const ziel = alsZielVorschlag(roh.ziel)
        if (ziel) {
          nachricht.ziel = ziel
          nachricht.ziel_uebernommen = roh.ziel_uebernommen === true
        }
        return [nachricht]
      })
    : []
  return {
    aktualisiert_am: typeof zeile.aktualisiert_am === 'string' ? zeile.aktualisiert_am : null,
    verlauf,
    merkzettel: typeof zeile.merkzettel === 'string' ? zeile.merkzettel : '',
  }
}

/** `fehlt` ist true, solange die Tabelle coach_gespraech nicht angelegt ist. */
export async function ladeGespraech(userId: string) {
  const { data, error } = await supabase
    .from('coach_gespraech')
    .select('aktualisiert_am, verlauf, merkzettel')
    .eq('user_id', userId)
    .maybeSingle()
  return { gespraech: alsGespraech(data), fehlt: tabelleFehlt(error), error }
}

export async function speichereGespraech(userId: string, gespraech: Pick<CoachGespraech, 'verlauf' | 'merkzettel'>) {
  const { error } = await supabase
    .from('coach_gespraech')
    .upsert(
      { user_id: userId, verlauf: gespraech.verlauf.slice(-VERLAUF_MAX), merkzettel: gespraech.merkzettel.slice(0, MERKZETTEL_MAX) },
      { onConflict: 'user_id' },
    )
  return { error }
}

// ---------- Ziele aus dem Gespräch ----------

/** Legt ein Ziel, das der Coach im Gespräch vorgeschlagen hat, direkt in den Zielpool. */
export async function legeZielAn(userId: string, vorschlag: ZielVorschlag) {
  const zeile = {
    user_id: userId,
    rahmen: RAHMEN,
    status: 'erforschen' as const,
    titel: vorschlag.titel,
    a_satz: vorschlag.a_satz,
    stern_satz: vorschlag.stern_satz,
    strecke: vorschlag.strecke,
    weil: vorschlag.weil,
    naechster_blick: vorschlag.naechster_blick,
    welt_satz: vorschlag.welt_satz,
  }
  let { data, error } = await supabase
    .from('coach_ideen')
    .insert({ ...zeile, etappen: neueEtappen(vorschlag.etappen) })
    .select('*')
    .single()
  // Fehlt die Spalte etappen noch, kommt das Ziel ohne Strategie in den Pool.
  if (spalteFehlt(error)) ({ data, error } = await supabase.from('coach_ideen').insert(zeile).select('*').single())
  return { idee: data ? alsIdee(data) : null, error }
}
