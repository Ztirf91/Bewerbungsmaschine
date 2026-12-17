import type { Idee, IdeeStatus } from '../types'

/** Merkliste zuerst, dann neue Vorschläge, dann Zurückgestelltes. Innerhalb der Gruppe die zuletzt geänderte Karte oben. */
export function gruppiereIdeen(ideen: Idee[]) {
  const nachZeit = (a: Idee, b: Idee) => b.aktualisiert_am.localeCompare(a.aktualisiert_am)
  const gruppe = (status: IdeeStatus) => ideen.filter((idee) => idee.status === status).sort(nachZeit)
  return {
    erforschen: gruppe('erforschen'),
    vorschlag: gruppe('vorschlag'),
    zurueckgestellt: gruppe('zurueckgestellt'),
  }
}
