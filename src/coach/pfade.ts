import { heuteIso } from '../lib/datum'
import type { Idee, Nachbereitung, PfadPruefungAnfrage, Rueckmeldung } from '../types'

export interface PfadStand {
  bewerbungen: number
  gespraeche: number
  absagen: number
  zusagen: number
  offen: number
}

/** Bewerbungen, die zu diesem Pfad zählen. Reine Entwürfe zählen mit, weil sie Arbeit an dem Pfad sind. */
export function bewerbungenZumPfad(idee: Idee, eintraege: Rueckmeldung[]): Rueckmeldung[] {
  return eintraege.filter((eintrag) => eintrag.pfad_id === idee.id)
}

export function pfadStand(idee: Idee, eintraege: Rueckmeldung[]): PfadStand {
  const eigene = bewerbungenZumPfad(idee, eintraege)
  const anzahl = (status: string) => eigene.filter((eintrag) => eintrag.status === status).length
  return {
    bewerbungen: eigene.length,
    gespraeche: eigene.filter((eintrag) => eintrag.status === 'Interview' || eintrag.interview_termin).length,
    absagen: anzahl('Absage'),
    zusagen: anzahl('Zusage'),
    offen: anzahl('Beworben'),
  }
}

/** Seit wann neue Rückmeldungen als „noch nicht angesehen“ gelten: letzte Prüfung, sonst das Festlegen. */
function letzterBlick(idee: Idee): string {
  return idee.pruefungen.at(-1)?.am ?? idee.pfad_seit ?? ''
}

export type PruefGrund = null | 'datum' | 'rueckmeldung'

/**
 * Wann ein Pfad wieder angesehen werden sollte: am eingetragenen Datum,
 * oder sobald seit dem letzten Blick eine Absage, eine Zusage oder ein Gespräch dazukam.
 */
export function pruefGrund(idee: Idee, eintraege: Rueckmeldung[]): PruefGrund {
  if (idee.pruefen_am && idee.pruefen_am <= heuteIso()) return 'datum'
  const seit = letzterBlick(idee)
  const neu = bewerbungenZumPfad(idee, eintraege).some(
    (eintrag) =>
      ['Absage', 'Zusage', 'Interview'].includes(eintrag.status) &&
      (!seit || Date.parse(eintrag.aktualisiert_am) > Date.parse(seit)),
  )
  return neu ? 'rueckmeldung' : null
}

function nachbereitungText(nachbereitung: Nachbereitung | null | undefined): string {
  if (!nachbereitung) return ''
  return [
    nachbereitung.eindruck && `Eindruck: ${nachbereitung.eindruck}`,
    nachbereitung.fragen && `Gefragt wurde: ${nachbereitung.fragen}`,
    nachbereitung.schwierig && `Schwierig war: ${nachbereitung.schwierig}`,
    nachbereitung.gelernt && `Gelernt: ${nachbereitung.gelernt}`,
  ]
    .filter(Boolean)
    .join(' · ')
    .slice(0, 900)
}

/** Was die KI für die Pfad-Prüfung zu sehen bekommt. Keine Anschreiben, keine Anzeigentexte. */
export function pruefungAnfrage(idee: Idee, eintraege: Rueckmeldung[]): PfadPruefungAnfrage {
  return {
    pfad: {
      titel: idee.titel,
      stern_satz: idee.stern_satz,
      hypothese: idee.hypothese,
      test: idee.test,
      abbruch: idee.abbruch,
      seit: idee.pfad_seit ?? '',
    },
    bewerbungen: bewerbungenZumPfad(idee, eintraege)
      .slice(0, 25)
      .map((eintrag) => ({
        firma: eintrag.firma ?? '',
        stelle: eintrag.stelle ?? '',
        status: eintrag.status,
        passung: eintrag.passung ?? '',
        notizen: (eintrag.notizen ?? '').trim().slice(0, 500),
        nachbereitung: nachbereitungText(eintrag.nachbereitung),
      })),
    fruehere_pruefungen: idee.pruefungen.slice(-5),
  }
}
