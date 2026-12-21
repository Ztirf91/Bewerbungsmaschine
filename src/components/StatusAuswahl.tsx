import { STATUS_WERTE, type BewerbungStatus } from '../types'

/** Farbe je Status, damit man den Stand in der Liste auf einen Blick sieht. */
const statusFarben: Record<BewerbungStatus, string> = {
  Entwurf: 'bg-gray-100 text-gray-800 border-gray-300',
  Beworben: 'bg-petrol-hell text-petrol border-petrol-rand',
  Interview: 'bg-amber-50 text-amber-900 border-amber-200',
  Absage: 'bg-red-50 text-red-800 border-red-200',
  Zusage: 'bg-green-50 text-green-800 border-green-200',
  Zurückgezogen: 'bg-gray-50 text-gray-700 border-gray-200',
}

interface StatusAuswahlProps {
  wert: BewerbungStatus
  onAendern: (status: BewerbungStatus) => void
  gesperrt?: boolean
  /** Für Screenreader, z. B. „Status für Firma X“ */
  beschriftung: string
}

export function StatusAuswahl({ wert, onAendern, gesperrt, beschriftung }: StatusAuswahlProps) {
  return (
    <select
      aria-label={beschriftung}
      value={wert}
      disabled={gesperrt}
      onChange={(e) => onAendern(e.target.value as BewerbungStatus)}
      className={`min-h-11 max-w-full rounded-md border px-3 py-1 text-sm font-medium disabled:opacity-50 ${statusFarben[wert]}`}
    >
      {STATUS_WERTE.map((status) => (
        <option key={status} value={status}>
          {status}
        </option>
      ))}
    </select>
  )
}
