import { useEffect, useRef } from 'react'
import { kontrastZuWeiss } from '../lib/lebenslauf'

// Farbwahl für den Lebenslauf. Die Farbe ersetzt die Hauptfarbe des gewählten Formats (Name, Linien, Kopf, Seitenleiste).
// Die Auswahl ist bewusst dunkel gehalten: In zwei Formaten steht weiße Schrift auf dieser Farbe.

const FARBEN = [
  { name: 'Navy', wert: '#1b365d' },
  { name: 'Kobalt', wert: '#1f4fa3' },
  { name: 'Petrol', wert: '#165451' },
  { name: 'Tannengrün', wert: '#1f4e3d' },
  { name: 'Bordeaux', wert: '#6b2d3c' },
  { name: 'Rost', wert: '#9a4a1f' },
  { name: 'Aubergine', wert: '#4a2a5a' },
  { name: 'Anthrazit', wert: '#2b3038' },
]

interface Props {
  /** Gewählte Farbe als #rrggbb. undefined: die Farbe des Formats. */
  wert: string | undefined
  /** Farbe des Formats, falls nichts gewählt ist. Startwert für die eigene Farbe. */
  standard: string
  gesperrt: boolean
  /** Fest gewählt: wird gespeichert. */
  onWahl: (farbe: string | undefined) => void
  /** Während man im Farbwähler zieht: nur die Vorschau ändert sich. */
  onVorschau: (farbe: string) => void
}

export function FarbAuswahl({ wert, standard, gesperrt, onWahl, onVorschau }: Props) {
  const waehler = useRef<HTMLInputElement>(null)

  // Der Browser meldet „change“ erst, wenn der Farbwähler geschlossen wird. Erst dann wird gespeichert;
  // Reacts onChange feuert dagegen bei jeder Bewegung im Wähler und ändert nur die Vorschau.
  useEffect(() => {
    const feld = waehler.current
    if (!feld) return
    const fertig = () => onWahl(feld.value)
    feld.addEventListener('change', fertig)
    return () => feld.removeEventListener('change', fertig)
  }, [onWahl])

  const eigene = wert !== undefined && !FARBEN.some((farbe) => farbe.wert === wert)
  const zuHell = wert !== undefined && kontrastZuWeiss(wert) < 4.5

  const kreis = (aktiv: boolean) =>
    `size-10 rounded-full border border-black/15 ${aktiv ? 'ring-2 ring-petrol ring-offset-2' : 'hover:ring-2 hover:ring-gray-300 hover:ring-offset-2'}`

  return (
    <fieldset disabled={gesperrt} className="space-y-2">
      <legend className="font-medium">Farbe</legend>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onWahl(undefined)}
          aria-pressed={wert === undefined}
          className={`min-h-11 rounded-md border px-3 py-1.5 text-sm ${wert === undefined ? 'border-petrol bg-petrol-hell font-medium text-petrol-dunkel' : 'border-gray-300 hover:border-petrol'}`}
        >
          Farbe des Formats
        </button>
        {FARBEN.map((farbe) => (
          <button
            key={farbe.wert}
            type="button"
            onClick={() => onWahl(farbe.wert)}
            aria-pressed={wert === farbe.wert}
            aria-label={farbe.name}
            title={farbe.name}
            className={kreis(wert === farbe.wert)}
            style={{ background: farbe.wert }}
          />
        ))}
        <label className={`flex items-center gap-2 min-h-11 rounded-md border py-1 pr-3 pl-1 text-sm ${eigene ? 'border-petrol font-medium' : 'border-gray-300'}`}>
          <input
            type="color"
            value={wert ?? standard}
            ref={waehler}
            onChange={(event) => onVorschau(event.target.value)}
            className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0"
          />
          Eigene Farbe
        </label>
      </div>
      {zuHell && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Diese Farbe ist recht hell. In den Formaten Studio und Atelier steht weiße Schrift darauf und wird schwer lesbar. Wähle dort eine dunklere.
        </p>
      )}
    </fieldset>
  )
}
