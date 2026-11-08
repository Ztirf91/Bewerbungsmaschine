import { eingabeKlassen } from '../Eingabefeld'

/** Schnellwahl für häufige Wünsche – ein Klick hängt den Begriff ans Wunschfeld an. */
const SCHNELLWAHL = ['kürzer', 'konkreter', 'persönlicher', 'sachlicher', 'mit Beleg aus dem Lebenslauf', 'anderer Einstieg']

interface Props {
  nr: number
  /** Kerngedanke des Absatzes (von der KI), falls bekannt */
  leitsatz?: string
  text: string
  onText: (text: string) => void
  markiert: boolean
  onMarkieren: (markiert: boolean) => void
  wunsch: string
  onWunsch: (wunsch: string) => void
  /** true, solange die KI diesen Absatz überarbeitet */
  arbeitet: boolean
  /** Text vor der letzten KI-Überarbeitung – dann gibt es „Rückgängig“. */
  vorher?: string
  onRueckgaengig: () => void
}

/** Ein Absatz des Haupttexts: direkt editierbar und zum Überarbeiten durch die KI markierbar. */
export function AbsatzBlock(props: Props) {
  const { nr, leitsatz, text, onText, markiert, onMarkieren, wunsch, onWunsch, arbeitet, vorher, onRueckgaengig } = props

  function schnellwahl(begriff: string) {
    onWunsch(wunsch.trim() ? `${wunsch.trim()}, ${begriff}` : begriff)
  }

  const rahmen = arbeitet
    ? 'border-petrol-mittel bg-petrol-hell animate-pulse'
    : markiert
      ? 'border-petrol bg-petrol-hell/40'
      : vorher !== undefined
        ? 'border-green-400 bg-green-50/40'
        : 'border-transparent'

  return (
    <div className={`rounded-md border-2 p-2 ${rahmen}`}>
      <div className="mb-1 flex items-center justify-between gap-2 text-xs text-gray-500">
        <span className="min-w-0">
          <span className="font-medium text-gray-600">Absatz {nr}</span>
          {leitsatz && <span className="text-gray-700"> · {leitsatz}</span>}
        </span>
        <div className="flex items-center gap-3">
          {vorher !== undefined && !arbeitet && (
            <>
              <span className="text-green-700">von der KI überarbeitet</span>
              <button type="button" onClick={onRueckgaengig} className="underline hover:text-gray-800">
                Rückgängig
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onMarkieren(!markiert)}
            disabled={arbeitet}
            aria-pressed={markiert}
            className={[
              'rounded-full border px-2 py-0.5 font-medium',
              markiert ? 'border-petrol bg-petrol text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-petrol',
            ].join(' ')}
          >
            {markiert ? '✓ zum Überarbeiten markiert' : '✨ überarbeiten'}
          </button>
        </div>
      </div>

      <textarea
        aria-label={`Absatz ${nr}`}
        className={`${eingabeKlassen} field-sizing-content min-h-24 leading-relaxed`}
        value={text}
        disabled={arbeitet}
        onChange={(e) => onText(e.target.value)}
      />

      {markiert && (
        <div className="mt-2 space-y-2">
          <input
            className={`${eingabeKlassen} text-sm`}
            placeholder="Wie soll der Absatz werden? z. B. „kürzer, mit dem Beispiel aus dem Ministerium“"
            value={wunsch}
            disabled={arbeitet}
            onChange={(e) => onWunsch(e.target.value)}
          />
          <div className="flex flex-wrap gap-1">
            {SCHNELLWAHL.map((begriff) => (
              <button
                key={begriff}
                type="button"
                disabled={arbeitet}
                onClick={() => schnellwahl(begriff)}
                className="rounded-full border border-gray-300 bg-white px-2 py-0.5 text-xs hover:bg-gray-100"
              >
                + {begriff}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
