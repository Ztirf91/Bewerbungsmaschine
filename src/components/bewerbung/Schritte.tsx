export type Schritt = 'pruefen' | 'schreiben' | 'abschicken'

const SCHRITTE: { id: Schritt; name: string; frage: string }[] = [
  { id: 'pruefen', name: 'Prüfen', frage: 'Passt die Stelle, und wo sind Lücken?' },
  { id: 'schreiben', name: 'Schreiben', frage: 'Anschreiben schärfen' },
  { id: 'abschicken', name: 'Abschicken', frage: 'Unterlagen, Schlussprüfung, Nachfassen' },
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
      <ol className="grid gap-2 sm:grid-cols-3">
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
                  'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition',
                  istAktiv ? 'border-petrol bg-petrol-hell shadow-sm' : 'border-gray-200 bg-white hover:border-petrol-rand',
                ].join(' ')}
              >
                <span
                  className={[
                    'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                    fertig ? 'bg-green-600 text-white' : istAktiv ? 'bg-petrol text-white' : 'bg-gray-100 text-gray-600',
                  ].join(' ')}
                  aria-hidden="true"
                >
                  {fertig ? '✓' : index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-petrol-dunkel">
                    {schritt.name}
                    {fertig && <span className="sr-only"> (erledigt)</span>}
                  </span>
                  <span className="block truncate text-xs text-gray-600">{schritt.frage}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
