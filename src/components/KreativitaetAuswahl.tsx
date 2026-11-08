import type { Kreativitaet } from '../types'

const STUFEN: { wert: Kreativitaet; name: string; beschreibung: string }[] = [
  { wert: 1, name: 'nüchtern', beschreibung: 'klassisch, zurückhaltend, direkt zur Sache' },
  { wert: 2, name: 'sachlich', beschreibung: 'knapp, mit konkretem Beleg im ersten Satz' },
  { wert: 3, name: 'ausgewogen', beschreibung: 'sachlich mit erkennbarer eigener Stimme' },
  { wert: 4, name: 'persönlich', beschreibung: 'Einstieg über eigene Erfahrung, mehr Motivation' },
  { wert: 5, name: 'mutig', beschreibung: 'starke These am Anfang, freier Aufbau' },
]

interface Props {
  wert: Kreativitaet
  onAendern: (wert: Kreativitaet) => void
  gesperrt?: boolean
}

/** Auswahl der Kreativitätsstufe 1–5 (wird auch beim Neu-Generieren gebraucht). */
export function KreativitaetAuswahl({ wert, onAendern, gesperrt }: Props) {
  return (
    <fieldset disabled={gesperrt}>
      <legend className="mb-1 block text-sm font-medium">Ton des Anschreibens</legend>
      <div className="grid gap-2 sm:grid-cols-5">
        {STUFEN.map((stufe) => (
          <label
            key={stufe.wert}
            className={[
              'cursor-pointer rounded-md border p-2 text-sm',
              wert === stufe.wert ? 'border-blue-900 bg-blue-50' : 'border-gray-300 bg-white hover:bg-gray-50',
            ].join(' ')}
          >
            <input
              type="radio"
              name="kreativitaet"
              value={stufe.wert}
              checked={wert === stufe.wert}
              onChange={() => onAendern(stufe.wert)}
              className="sr-only"
            />
            <span className="block font-medium">
              {stufe.wert} · {stufe.name}
            </span>
            <span className="block text-xs text-gray-600">{stufe.beschreibung}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
