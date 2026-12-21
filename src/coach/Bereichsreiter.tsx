interface Props<T extends string> {
  label: string
  optionen: ReadonlyArray<{ id: T; name: string }>
  aktiv: T
  onWahl: (id: T) => void
  offen?: Partial<Record<T, number>>
}

/** Eine Tabposition für die ganze Leiste. Die zugehörigen Bereiche bleiben beim Wechsel eingebaut. */
export function Bereichsreiter<T extends string>({ label, optionen, aktiv, onWahl, offen }: Props<T>) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-x-4 border-b border-tinte/15 sm:gap-x-6">
      {optionen.map(({ id, name }, index) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`reiter-${id}`}
          aria-controls={`bereich-${id}`}
          aria-selected={aktiv === id}
          tabIndex={aktiv === id ? 0 : -1}
          onClick={() => onWahl(id)}
          onKeyDown={(event) => {
            const n = optionen.length
            const ziel = {
              ArrowLeft: (index + n - 1) % n,
              ArrowRight: (index + 1) % n,
              Home: 0,
              End: n - 1,
            }[event.key]
            if (ziel === undefined) return
            event.preventDefault()
            const naechster = optionen[ziel]!.id
            onWahl(naechster)
            document.getElementById(`reiter-${naechster}`)?.focus()
          }}
          className={`-mb-px flex min-h-11 items-center gap-2 border-b-2 text-sm font-medium ${
            aktiv === id ? 'border-orange text-petrol-dunkel' : 'border-transparent text-gray-600 hover:border-tinte/30 hover:text-tinte'
          }`}
        >
          {name}
          {Boolean(offen?.[id]) && (
            <span className="rounded bg-creme px-1.5 text-xs font-semibold text-orange-900">
              {offen?.[id]}<span className="sr-only"> offen</span>
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
