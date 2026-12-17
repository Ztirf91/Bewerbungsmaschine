import type { Idee, Rueckmeldung } from '../types'

/** Ein reiner Entwurf ohne Notiz und Termin ist noch keine Rückmeldung. */
export function zaehltAlsRueckmeldung(eintrag: Rueckmeldung): boolean {
  return eintrag.status !== 'Entwurf' || Boolean(eintrag.notizen?.trim()) || Boolean(eintrag.interview_termin)
}

const ZIEL_FRAGE_STATUS = ['Absage', 'Zusage', 'Interview']

function spaeter(a: string, b: string | null): boolean {
  if (!b) return true
  return Date.parse(a) > Date.parse(b)
}

export interface KreislaufStand {
  rueckmeldungen: number
  neuSeitDu: number
  neuSeitWelt: number
  zielFrage: boolean
}

/**
 * Was seit dem letzten Stand an Erfahrung dazugekommen ist.
 * Fehlt ein Stand ganz, zählt jede Rückmeldung als neu.
 */
export function kreislaufStand(
  eintraege: Rueckmeldung[],
  duAm: string | null,
  weltAm: string | null,
  ziel: Idee | null,
): KreislaufStand {
  const zaehlen = eintraege.filter(zaehltAlsRueckmeldung)
  return {
    rueckmeldungen: zaehlen.length,
    neuSeitDu: zaehlen.filter((eintrag) => spaeter(eintrag.aktualisiert_am, duAm)).length,
    neuSeitWelt: zaehlen.filter((eintrag) => spaeter(eintrag.aktualisiert_am, weltAm)).length,
    zielFrage: Boolean(
      ziel &&
        zaehlen.some(
          (eintrag) => ZIEL_FRAGE_STATUS.includes(eintrag.status) && spaeter(eintrag.aktualisiert_am, ziel.aktualisiert_am),
        ),
    ),
  }
}
