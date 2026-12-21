import { useState } from 'react'
import { formatiereDatum } from '../../lib/datum'
import { KANAL_WERTE, type Bewerbung, type Kanal } from '../../types'

interface Props {
  bewerbung: Bewerbung
  onAbschicken: (kanal: Kanal | null) => Promise<void>
  /** true direkt nach dem Abschicken: Anschreiben und Lebenslauf gleiten einmal in die Mappe. */
  feier?: boolean
}

/** Der Abschluss: ein Knopf, der Status, Datum und die Erinnerung zum Nachfassen setzt. */
export function AbgeschicktKasten({ bewerbung, onAbschicken, feier }: Props) {
  const [kanal, setKanal] = useState<Kanal | ''>(bewerbung.kanal ?? '')
  const [speichert, setSpeichert] = useState(false)

  if (bewerbung.status !== 'Entwurf') {
    return (
      <section className="flex items-center gap-4 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-950">
        {feier && (
          <div className="mappe" aria-hidden="true">
            <span className="mappe-blatt" />
            <span className="mappe-blatt mappe-blatt-zwei" />
            <span className="mappe-deckel" />
          </div>
        )}
        <div>
        <h2 className="text-lg font-semibold">
          {bewerbung.beworben_am ? `Abgeschickt am ${formatiereDatum(bewerbung.beworben_am)}` : `Status: ${bewerbung.status}`}
        </h2>
        <p className="mt-1">
          {bewerbung.naechster_schritt_am
            ? `Nächster Schritt: ${bewerbung.naechster_schritt ?? 'offen'} bis ${formatiereDatum(bewerbung.naechster_schritt_am)}. Der Tracker erinnert dich daran.`
            : 'Unten kannst du den nächsten Schritt, Termine und Notizen festhalten.'}
        </p>
        </div>
      </section>
    )
  }

  async function abschicken() {
    setSpeichert(true)
    await onAbschicken(kanal || null)
    setSpeichert(false)
  }

  return (
    <section className="rounded-xl border-2 border-petrol bg-petrol-hell/50 p-4">
      <h2 className="text-lg font-semibold">Abgeschickt?</h2>
      <p className="mt-1 text-sm text-gray-700">
        Die App verschickt nichts selbst. Wenn die Bewerbung raus ist, halt es hier fest: Der Status wechselt auf
        „Beworben“ mit dem heutigen Datum, und der Tracker erinnert dich in 14 Tagen ans Nachfassen.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block font-medium">Worüber?</span>
          <select
            value={kanal}
            onChange={(event) => setKanal(event.target.value as Kanal | '')}
            disabled={speichert}
            className="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-sm"
          >
            <option value="">Keine Angabe</option>
            {KANAL_WERTE.map((wert) => (
              <option key={wert}>{wert}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => void abschicken()}
          disabled={speichert}
          className="rounded-md bg-petrol px-5 py-2 font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
        >
          {speichert ? 'Wird gespeichert …' : 'Als abgeschickt markieren'}
        </button>
      </div>
    </section>
  )
}
