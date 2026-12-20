import { spalteFehlt, supabase } from '../lib/supabase'

export const UMKREIS_WERTE = [10, 25, 50, 100] as const
export const ORTE_MAX = 4
export const BEGRIFFE_MAX = 6

export interface SuchRahmen {
  orte: string[]
  umkreis: number
}

/** Orte und Umkreis der Person. Leer, wenn noch nichts gespeichert ist oder die Tabelle fehlt (Migration 20261218). */
export async function ladeSuchRahmen(userId: string) {
  const { data, error } = await supabase.from('stellensuche').select('orte, umkreis').eq('user_id', userId).maybeSingle()
  if (error) return { rahmen: null, tabelleFehlt: tabelleFehlt(error), error }
  if (!data) return { rahmen: null, tabelleFehlt: false, error: null }
  const orte = Array.isArray(data.orte)
    ? data.orte.filter((ort): ort is string => typeof ort === 'string' && ort.trim() !== '').slice(0, ORTE_MAX)
    : []
  return { rahmen: { orte, umkreis: Number(data.umkreis) || 25 } as SuchRahmen, tabelleFehlt: false, error: null }
}

export async function speichereSuchRahmen(userId: string, rahmen: SuchRahmen) {
  const { error } = await supabase
    .from('stellensuche')
    .upsert({ user_id: userId, orte: rahmen.orte, umkreis: rahmen.umkreis }, { onConflict: 'user_id' })
  return { error }
}

function tabelleFehlt(error: { code?: string; message: string }): boolean {
  return error.code === 'PGRST205' || error.code === '42P01' || spalteFehlt(error as Parameters<typeof spalteFehlt>[0])
}
