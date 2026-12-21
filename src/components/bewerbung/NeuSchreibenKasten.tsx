import { useEffect, useState } from 'react'
import type { Kreativitaet } from '../../types'
import { eingabeKlassen } from '../Eingabefeld'
import { useMaschinenRegler } from '../../maschine/maschine'
import { KreativitaetAuswahl } from '../KreativitaetAuswahl'

interface Props {
  startKreativitaet: Kreativitaet
  laeuft: boolean
  onStart: (kreativitaet: Kreativitaet, wuensche: string) => void
}

/** Feedback an die KI: ein Freitextfeld plus Ton – egal ob für einen Absatz oder das ganze Anschreiben. */
export function NeuSchreibenKasten({ startKreativitaet, laeuft, onStart }: Props) {
  const [offen, setOffen] = useState(false)
  const [kreativitaet, setKreativitaet] = useState<Kreativitaet>(startKreativitaet)
  const [wuensche, setWuensche] = useState('')
  const [sekunden, setSekunden] = useState(0)

  // Dreht man am „Mehr Ich“-Regler der Maschine, öffnet sich dieser Kasten mit der gewählten Stufe.
  useMaschinenRegler(kreativitaet, (stufe) => {
    setKreativitaet(stufe)
    setOffen(true)
  })

  useEffect(() => {
    if (!laeuft) return
    const intervall = setInterval(() => setSekunden((s) => s + 1), 1000)
    return () => clearInterval(intervall)
  }, [laeuft])

  if (!offen && !laeuft) {
    return (
      <button
        type="button"
        onClick={() => setOffen(true)}
        className="rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell"
      >
        Ganzes Anschreiben neu schreiben …
      </button>
    )
  }

  return (
    <div className="space-y-3 rounded-md border border-petrol-rand bg-petrol-hell/50 p-3">
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Was soll am ganzen Anschreiben anders werden?</span>
        <textarea
          className={`${eingabeKlassen} min-h-20 text-sm`}
          placeholder="z. B. „Einstieg direkter, insgesamt kürzer, Projekt X stärker betonen.“"
          value={wuensche}
          disabled={laeuft}
          onChange={(e) => setWuensche(e.target.value)}
        />
        <span className="mt-1 block text-xs text-gray-500">
          Lass das Feld frei für einen neuen Einstieg. Deine bisherige Fassung kannst du nach dem Ersetzen wiederherstellen.
        </span>
      </label>
      <KreativitaetAuswahl wert={kreativitaet} onAendern={setKreativitaet} gesperrt={laeuft} />

      {laeuft ? (
        <div className="flex items-center gap-3 text-sm text-petrol" role="status">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-petrol border-t-transparent" />
          <span className="text-schimmer">Die Maschine schreibt das Anschreiben neu …</span> <span aria-live="off">{sekunden} s</span>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setSekunden(0)
              onStart(kreativitaet, wuensche.trim())
            }}
            className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel"
          >
            Neu schreiben
          </button>
          <button type="button" onClick={() => setOffen(false)} className="text-sm underline">
            Schließen
          </button>
        </div>
      )}
    </div>
  )
}
