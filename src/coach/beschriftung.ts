import type { Strecke } from '../types'

export const STRECKE_NAME: Record<Strecke, string> = {
  kurz: 'kurze Strecke',
  laenger: 'längere Strecke',
  sehr_lang: 'sehr lange Strecke',
}

/** Wie weit der Stern von Punkt A weg liegt. A bleibt links. */
export const STERN_LINKS: Record<Strecke, string> = {
  kurz: '34%',
  laenger: '66%',
  sehr_lang: '94%',
}
