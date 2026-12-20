import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Ladehinweis } from '../components/Ladehinweis'
import { entscheideFreigabe, type FreigabeAntwort } from '../lib/zugang'

const STATUS_NAME = { angefragt: 'wartet auf Freigabe', freigegeben: 'ist freigegeben', gesperrt: 'ist gesperrt' } as const

/**
 * Ziel der Links aus der Freigabe-Mail. Die Seite steht in keinem Menü.
 * Erst der Klick auf den Knopf ändert etwas: Mailprogramme öffnen Links manchmal vorab, das darf niemanden freigeben.
 */
export function FreigabePage() {
  const [parameter] = useSearchParams()
  const u = parameter.get('u') ?? ''
  const a = parameter.get('a') ?? ''
  const s = parameter.get('s') ?? ''

  const [stand, setStand] = useState<FreigabeAntwort | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const [arbeitet, setArbeitet] = useState(false)

  useEffect(() => {
    let abgebrochen = false
    entscheideFreigabe({ u, a, s }, false).then((ergebnis) => {
      if (abgebrochen) return
      if (ergebnis.fehler !== null) setFehler(ergebnis.fehler)
      else setStand(ergebnis.daten)
    })
    return () => {
      abgebrochen = true
    }
  }, [u, a, s])

  async function bestaetigen() {
    setArbeitet(true)
    setFehler(null)
    const ergebnis = await entscheideFreigabe({ u, a, s }, true)
    setArbeitet(false)
    if (ergebnis.fehler !== null) setFehler(ergebnis.fehler)
    else setStand(ergebnis.daten)
  }

  const freigeben = stand?.aktion === 'freigeben'

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-papier px-4 py-12 text-tinte">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-petrol/10 bg-white p-6 shadow-lg shadow-petrol/5">
        <h1 className="font-titel text-2xl font-bold text-petrol-dunkel">Zugang zur Bewerbungsmaschine</h1>

        {!stand && !fehler && <Ladehinweis text="Der Link wird geprüft …" />}
        {fehler && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-900">
            {fehler}
          </p>
        )}

        {stand && !stand.erledigt && (
          <>
            <p className="text-sm text-gray-700">
              <span className="font-medium">{stand.email}</span> {STATUS_NAME[stand.status]}.
            </p>
            <p className="text-sm text-gray-700">
              {freigeben
                ? 'Mit der Freigabe kann die Person die App nutzen. Ihre KI-Aufrufe laufen über deinen OpenAI-Schlüssel.'
                : 'Mit der Sperre kommt die Person nicht mehr in die App und löst keine KI-Aufrufe mehr aus. Ihre Daten bleiben erhalten.'}
            </p>
            <button
              type="button"
              onClick={() => void bestaetigen()}
              disabled={arbeitet}
              className={`w-full rounded-md px-4 py-2 font-medium disabled:opacity-50 ${
                freigeben ? 'bg-petrol text-white hover:bg-petrol-dunkel' : 'border border-red-300 bg-white text-red-800 hover:bg-red-50'
              }`}
            >
              {arbeitet ? 'Wird gespeichert …' : freigeben ? 'Jetzt freigeben' : 'Jetzt sperren'}
            </button>
          </>
        )}

        {stand?.erledigt && (
          <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-900">
            Erledigt: <span className="font-medium">{stand.email}</span> {STATUS_NAME[stand.status]}.{' '}
            {stand.status === 'freigegeben' && 'Sag der Person Bescheid. Eine Mail bekommt sie von der App nicht.'}
          </p>
        )}
      </div>
    </div>
  )
}
