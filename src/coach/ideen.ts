import type { Idee, IdeeStatus } from '../types'
import { sortierePfade } from './daten'

/**
 * Zielpool zuerst, dann neue Vorschläge, dann Zurückgestelltes.
 * Im Zielpool stehen die festgelegten Pfade oben (Hauptpfad zuerst), danach die zuletzt geänderte Karte.
 */
export function gruppiereIdeen(ideen: Idee[]) {
  const nachZeit = (a: Idee, b: Idee) => b.aktualisiert_am.localeCompare(a.aktualisiert_am)
  const gruppe = (status: IdeeStatus) => ideen.filter((idee) => idee.status === status).sort(nachZeit)
  const zielpool = gruppe('erforschen')
  const pfade = sortierePfade(zielpool.filter((idee) => idee.pfad_seit))
  return {
    pfade,
    erforschen: [...pfade, ...zielpool.filter((idee) => !idee.pfad_seit)],
    vorschlag: gruppe('vorschlag'),
    zurueckgestellt: gruppe('zurueckgestellt'),
  }
}
