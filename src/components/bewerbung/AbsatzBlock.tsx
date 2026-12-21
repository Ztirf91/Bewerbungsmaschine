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
  /** Leuchtet auf, weil die Maus auf einer Randnotiz zu diesem Absatz steht. */
  hervorgehoben?: boolean
  /** Wie viele Anforderungen der Stelle dieser Absatz belegt (laut letzter KI-Fassung). */
  belegt?: number
  /** Maus oder Tastatur ist auf dem Absatz: Die Randnotizen dazu leuchten auf. */
  onZeigen?: (an: boolean) => void
}

/**
 * Ein Absatz auf dem Briefblatt: Man schreibt direkt hinein. Am Rand stehen Nummer und der Knopf,
 * mit dem man den Absatz für die KI markiert.
 */
export function AbsatzBlock(props: Props) {
  const { nr, leitsatz, text, onText, markiert, onMarkieren, wunsch, onWunsch, arbeitet, vorher, onRueckgaengig, hervorgehoben, belegt, onZeigen } = props

  function schnellwahl(begriff: string) {
    onWunsch(wunsch.trim() ? `${wunsch.trim()}, ${begriff}` : begriff)
  }

  const zustand = arbeitet ? 'arbeitet' : markiert ? 'markiert' : hervorgehoben ? 'fokus' : vorher !== undefined ? 'neu' : 'ruhe'

  return (
    <div
      id={`absatz-${nr}`}
      className="blatt-absatz"
      data-zustand={zustand}
      onMouseEnter={() => onZeigen?.(true)}
      onMouseLeave={() => onZeigen?.(false)}
      onFocus={() => onZeigen?.(true)}
      onBlur={() => onZeigen?.(false)}
    >
      <div className="blatt-rand">
        <span className="min-w-0" title={leitsatz || undefined}>
          <span className="font-semibold text-gray-600">{nr}</span>
          {leitsatz && <span> · {leitsatz}</span>}
          {belegt ? <span className="text-petrol"> · belegt {belegt === 1 ? 'eine Anforderung' : `${belegt} Anforderungen`}</span> : null}
        </span>
        <span className="flex flex-wrap items-center gap-2">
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
            aria-label={markiert ? `Markierung aufheben für Absatz ${nr}` : `Überarbeiten von Absatz ${nr}`}
            className={[
              'min-h-10 rounded-md border px-2 py-0.5 font-medium',
              markiert ? 'border-petrol bg-petrol text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-petrol',
            ].join(' ')}
          >
            {markiert ? 'Markierung aufheben' : 'Überarbeiten'}
          </button>
        </span>
      </div>

      <textarea aria-label={`Absatz ${nr}`} className="blatt-feld" value={text} disabled={arbeitet} onChange={(e) => onText(e.target.value)} />

      {markiert && (
        <div className="blatt-zettel">
          <input
            className="w-full rounded-md border border-petrol-rand bg-white px-2.5 py-1.5 text-sm"
            aria-label={`Änderungswunsch für Absatz ${nr}`}
            placeholder="Was möchtest du ändern?"
            value={wunsch}
            disabled={arbeitet}
            onChange={(e) => onWunsch(e.target.value)}
          />
          <div className="mt-2 flex flex-wrap gap-1">
            {SCHNELLWAHL.map((begriff) => (
              <button
                key={begriff}
                type="button"
                disabled={arbeitet}
                onClick={() => schnellwahl(begriff)}
                className="min-h-10 rounded-md border border-gray-300 bg-white px-2 py-0.5 text-xs hover:bg-gray-100"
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
