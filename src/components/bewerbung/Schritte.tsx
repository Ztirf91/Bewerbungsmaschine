export type Schritt = 'pruefen' | 'schreiben' | 'abschicken'

const SCHRITTE: { id: Schritt; name: string; frage: string }[] = [
  { id: 'pruefen', name: 'Prüfen', frage: 'Passung und Belege' },
  { id: 'schreiben', name: 'Schreiben', frage: 'Anschreiben und Lebenslauf' },
  { id: 'abschicken', name: 'Abschicken', frage: 'Prüfung und Download' },
]

interface Props {
  aktiv: Schritt
  /** Schritte, die schon erledigt sind (bekommen einen Haken). */
  erledigt: Schritt[]
  onWahl: (schritt: Schritt) => void
}

/** Die drei Schritte einer Bewerbung als Leiste. Jeder ist jederzeit anklickbar. */
export function Schritte({ aktiv, erledigt, onWahl }: Props) {
  return (
    <nav aria-label="Schritte der Bewerbung">
      <ol className="grid grid-cols-3 gap-1 sm:gap-3">
        {SCHRITTE.map((schritt, index) => {
          const istAktiv = schritt.id === aktiv
          const fertig = erledigt.includes(schritt.id)
          return (
            <li key={schritt.id}>
              <button
                type="button"
                onClick={() => onWahl(schritt.id)}
                aria-current={istAktiv ? 'step' : undefined}
                className={[
                  'flex h-full w-full flex-col items-center gap-1 border-b-2 px-1 py-3 text-xs sm:flex-row sm:gap-3 sm:px-2 sm:text-left sm:text-base',
                  istAktiv ? 'border-petrol bg-petrol-hell/50' : 'border-tinte/15 hover:border-petrol',
                ].join(' ')}
              >
                <span
                  className={[
                    'flex size-6 shrink-0 items-center justify-center font-semibold tabular-nums sm:size-8',
                    istAktiv ? 'rounded-md bg-petrol text-white' : fertig ? 'text-petrol' : 'text-gray-600',
                  ].join(' ')}
                  aria-hidden="true"
                >
                  {fertig ? '✓' : `0${index + 1}`}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-petrol-dunkel">
                    {schritt.name}
                    {fertig && <span className="sr-only"> (erledigt)</span>}
                  </span>
                  <span className="hidden text-sm text-gray-600 sm:block">{schritt.frage}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
