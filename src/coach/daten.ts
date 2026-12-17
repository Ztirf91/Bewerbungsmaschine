import type { PostgrestError } from '@supabase/supabase-js'
import type { BildStand, DuEingabe, DuStand, Idee, IdeeAenderung, IdeeEntwurf, WeltKarte, WeltStand } from '../types'
import { RAHMEN } from '../types'
import { supabase } from '../lib/supabase'
import { alsBildStand, alsWeltKarte } from './bild'
import { alsDuEingabe } from './du'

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

function alsIdee(zeile: unknown): Idee {
  const idee = zeile as Idee
  return { ...idee, welt_karte: alsWeltKarte(idee.welt_karte) }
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

  const { error: insertFehler } = await supabase.from('coach_ideen').insert(zeilen)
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
