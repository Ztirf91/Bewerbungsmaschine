import { ZUKUNFT_LAGEN, type Zukunft, type ZukunftLage } from '../types'

/** Liest eine gespeicherte Zukunftsprüfung. Alles Unbrauchbare wird zu null, damit die Karte nie daran scheitert. */
export function alsZukunft(wert: unknown): Zukunft | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const texte = (liste: unknown, max: number) =>
    Array.isArray(liste) ? liste.filter((eintrag): eintrag is string => typeof eintrag === 'string' && eintrag.trim() !== '').map((eintrag) => eintrag.trim()).slice(0, max) : []
  const aufgaben = (Array.isArray(roh.aufgaben) ? roh.aufgaben : [])
    .map((eintrag) => (typeof eintrag === 'object' && eintrag !== null ? (eintrag as Record<string, unknown>) : {}))
    .map((eintrag) => ({
      aufgabe: typeof eintrag.aufgabe === 'string' ? eintrag.aufgabe.trim() : '',
      lage: ZUKUNFT_LAGEN.includes(eintrag.lage as ZukunftLage) ? (eintrag.lage as ZukunftLage) : ('ki_hilft' as ZukunftLage),
      warum: typeof eintrag.warum === 'string' ? eintrag.warum.trim() : '',
    }))
    .filter((eintrag) => eintrag.aufgabe)
    .slice(0, 10)
  if (aufgaben.length === 0) return null
  return {
    grosses_bild: typeof roh.grosses_bild === 'string' ? roh.grosses_bild.trim() : '',
    einordnung: typeof roh.einordnung === 'string' ? roh.einordnung.trim() : '',
    aufgaben,
    dein_vorteil: texte(roh.dein_vorteil, 5),
    hebel: texte(roh.hebel, 4),
    offen: texte(roh.offen, 4),
    erstellt_am: typeof roh.erstellt_am === 'string' ? roh.erstellt_am : new Date().toISOString(),
  }
}
