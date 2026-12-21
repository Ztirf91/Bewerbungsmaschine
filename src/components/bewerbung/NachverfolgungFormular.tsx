import { useEffect, useState } from 'react'
import { ausDatumZeitEingabe, zuDatumZeitEingabe } from '../../lib/datum'
import { KANAL_WERTE, type Bewerbung, type BewerbungAenderung, type Idee, type Kanal } from '../../types'
import { Eingabefeld, eingabeKlassen } from '../Eingabefeld'

interface Props {
  onOffen: (offen: boolean) => void
  bewerbung: Bewerbung
  /** Die festgelegten Pfade aus dem Karrierecoach. Leer, wenn es noch keine gibt. */
  pfade: Idee[]
  onSpeichern: (aenderung: BewerbungAenderung) => Promise<boolean>
}

/** Im Formular nur Texte – leere Felder werden beim Speichern zu null. */
function ausBewerbung(b: Bewerbung) {
  return {
    naechster_schritt: b.naechster_schritt ?? '',
    naechster_schritt_am: b.naechster_schritt_am ?? '',
    kanal: b.kanal ?? '',
    pfad_id: b.pfad_id ?? '',
    interview_termin: zuDatumZeitEingabe(b.interview_termin),
    notizen: b.notizen ?? '',
  }
}

/** Nächster Schritt, Kanal, Interviewtermin, Notizen. */
export function NachverfolgungFormular({ onOffen, bewerbung, pfade, onSpeichern }: Props) {
  const gespeichert = ausBewerbung(bewerbung)
  const [werte, setWerte] = useState(gespeichert)
  const [speichert, setSpeichert] = useState(false)

  const geaendert = (Object.keys(werte) as (keyof typeof werte)[]).some((k) => werte[k] !== gespeichert[k])

  useEffect(() => {
    onOffen(geaendert)
    return () => onOffen(false)
  }, [geaendert, onOffen])

  function aendern(feld: keyof typeof werte, wert: string) {
    setWerte((alt) => ({ ...alt, [feld]: wert }))
  }

  async function speichern() {
    setSpeichert(true)
    await onSpeichern({
      naechster_schritt: werte.naechster_schritt.trim() || null,
      naechster_schritt_am: werte.naechster_schritt_am || null,
      kanal: (werte.kanal || null) as Kanal | null,
      interview_termin: ausDatumZeitEingabe(werte.interview_termin),
      notizen: werte.notizen.trim() || null,
      // Nur schicken, wenn sich der Pfad geändert hat. Sonst scheitert das Speichern, solange die Spalte noch fehlt.
      ...(werte.pfad_id !== gespeichert.pfad_id ? { pfad_id: werte.pfad_id || null } : {}),
    })
    setSpeichert(false)
  }

  return (
    <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-4">
      <h2 className="text-lg font-semibold">Nachverfolgung</h2>

      <Eingabefeld label="Nächster Schritt">
        <input
          className={eingabeKlassen}
          placeholder="z. B. Nachfassen per Mail"
          value={werte.naechster_schritt}
          onChange={(e) => aendern('naechster_schritt', e.target.value)}
        />
      </Eingabefeld>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <Eingabefeld label="Bis wann">
          <input
            type="date"
            className={eingabeKlassen}
            value={werte.naechster_schritt_am}
            onChange={(e) => aendern('naechster_schritt_am', e.target.value)}
          />
        </Eingabefeld>
        <Eingabefeld label="Kanal">
          <select className={eingabeKlassen} value={werte.kanal} onChange={(e) => aendern('kanal', e.target.value)}>
            <option value="">–</option>
            {KANAL_WERTE.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </Eingabefeld>
      </div>
      {pfade.length > 0 && (
        <Eingabefeld label="Pfad" hinweis="Zu welchem Pfad aus dem Karrierecoach diese Bewerbung zählt.">
          <select className={eingabeKlassen} value={werte.pfad_id} onChange={(e) => aendern('pfad_id', e.target.value)}>
            <option value="">Kein Pfad</option>
            {pfade.map((pfad) => (
              <option key={pfad.id} value={pfad.id}>
                {pfad.titel}
              </option>
            ))}
            {werte.pfad_id && !pfade.some((pfad) => pfad.id === werte.pfad_id) && (
              <option value={werte.pfad_id}>Früherer Pfad</option>
            )}
          </select>
        </Eingabefeld>
      )}
      <Eingabefeld label="Interviewtermin">
        <input
          type="datetime-local"
          className={eingabeKlassen}
          value={werte.interview_termin}
          onChange={(e) => aendern('interview_termin', e.target.value)}
        />
      </Eingabefeld>
      <Eingabefeld label="Notizen">
        <textarea
          className={`${eingabeKlassen} min-h-24`}
          value={werte.notizen}
          onChange={(e) => aendern('notizen', e.target.value)}
        />
      </Eingabefeld>

      <button
        type="button"
        onClick={speichern}
        disabled={!geaendert || speichert}
        className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
      >
        {speichert ? 'Wird gespeichert …' : 'Nachverfolgung speichern'}
      </button>
    </section>
  )
}
