import { useState, type KeyboardEvent } from 'react'

interface Props {
  id: string
  beschriftung: string
  eintraege: string[]
  onAenderung: (eintraege: string[]) => void
  platzhalter: string
  max: number
  gesperrt: boolean
}

/**
 * Eingabefeld, in dem die Einträge als Marken stehen. Enter oder Komma fügt hinzu,
 * Rücktaste im leeren Feld nimmt die letzte Marke weg, das Kreuz eine bestimmte.
 */
export function MarkenEingabe({ id, beschriftung, eintraege, onAenderung, platzhalter, max, gesperrt }: Props) {
  const [text, setText] = useState('')
  const voll = eintraege.length >= max

  function hinzufuegen() {
    const neu = text.trim().replace(/,$/, '').trim().slice(0, 80)
    setText('')
    if (!neu || voll) return
    if (eintraege.some((eintrag) => eintrag.toLowerCase() === neu.toLowerCase())) return
    onAenderung([...eintraege, neu])
  }

  function taste(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      hinzufuegen()
    } else if (event.key === 'Backspace' && !text && eintraege.length > 0) {
      onAenderung(eintraege.slice(0, -1))
    }
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {beschriftung}
      </label>
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-2 py-1.5 focus-within:border-petrol focus-within:ring-2 focus-within:ring-petrol/20">
        {eintraege.map((eintrag) => (
          <span key={eintrag} className="flex items-center gap-1 rounded-full bg-petrol-hell py-0.5 pr-1 pl-2.5 text-sm text-petrol-dunkel">
            {eintrag}
            <button
              type="button"
              onClick={() => onAenderung(eintraege.filter((alt) => alt !== eintrag))}
              disabled={gesperrt}
              aria-label={`${eintrag} entfernen`}
              className="flex size-5 items-center justify-center rounded-full hover:bg-petrol/15 disabled:opacity-50"
            >
              ×
            </button>
          </span>
        ))}
        <input
          id={id}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={taste}
          onBlur={hinzufuegen}
          disabled={gesperrt || voll}
          placeholder={voll ? '' : eintraege.length === 0 ? platzhalter : 'weiterer …'}
          className="min-w-28 flex-1 bg-transparent px-1 py-1 text-sm outline-none disabled:cursor-not-allowed"
        />
      </div>
    </div>
  )
}
