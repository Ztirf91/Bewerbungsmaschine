import { useState, type FormEvent } from 'react'
import type { Etappe } from '../types'
import { ETAPPEN_MAX } from '../types'
import { feld, knopfLeise } from './klassen'

interface Props {
  etappen: Etappe[]
  /** Jede Änderung wird sofort gespeichert: abhaken, ergänzen, entfernen, verschieben. */
  onAenderung: (etappen: Etappe[]) => void
  /** Die KI entwickelt die Etappen (neu oder ab der ersten offenen). */
  onEntwickeln: () => void
  entwickelt: boolean
  gesperrt: boolean
}

/** Die Strategie zum Ziel: Etappen in der Reihenfolge, in der sie anstehen. */
export function EtappenListe({ etappen, onAenderung, onEntwickeln, entwickelt, gesperrt }: Props) {
  const [neu, setNeu] = useState('')

  function hinzufuegen(event: FormEvent) {
    event.preventDefault()
    const text = neu.trim().slice(0, 240)
    if (!text || etappen.length >= ETAPPEN_MAX) return
    onAenderung([...etappen, { id: crypto.randomUUID(), text, erledigt: false }])
    setNeu('')
  }

  function verschiebe(index: number, um: number) {
    const ziel = index + um
    if (ziel < 0 || ziel >= etappen.length) return
    const liste = [...etappen]
    const [eintrag] = liste.splice(index, 1)
    liste.splice(ziel, 0, eintrag!)
    onAenderung(liste)
  }

  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-medium">Strategie: Etappen von A zum Stern</h4>
        <button type="button" onClick={onEntwickeln} disabled={gesperrt} className={knopfLeise}>
          {entwickelt ? 'Der Coach entwickelt …' : etappen.length === 0 ? 'Vom Coach entwickeln lassen' : 'Vom Coach überarbeiten lassen'}
        </button>
      </div>

      {etappen.length === 0 ? (
        <p className="text-gray-600">Noch keine Etappen. Die erste sollte klein sein und die größte Unsicherheit prüfen.</p>
      ) : (
        <ol className="space-y-1">
          {etappen.map((etappe, index) => (
            <li key={etappe.id} className="flex items-start gap-2 rounded-md px-1 py-1 hover:bg-gray-50">
              <input
                id={`etappe-${etappe.id}`}
                type="checkbox"
                checked={etappe.erledigt}
                onChange={() => onAenderung(etappen.map((alt) => (alt.id === etappe.id ? { ...alt, erledigt: !alt.erledigt } : alt)))}
                disabled={gesperrt}
                className="mt-1 size-4 shrink-0 accent-petrol"
              />
              <label htmlFor={`etappe-${etappe.id}`} className={`min-w-0 flex-1 cursor-pointer ${etappe.erledigt ? 'text-gray-500 line-through' : ''}`}>
                <span className="mr-1 text-xs text-gray-500">{index + 1}.</span>
                {etappe.text}
              </label>
              <span className="flex shrink-0 gap-1 text-xs text-gray-500">
                <button type="button" onClick={() => verschiebe(index, -1)} disabled={gesperrt || index === 0} aria-label={`Etappe ${index + 1} nach oben`} className="px-1 hover:text-gray-900 disabled:opacity-30">
                  ↑
                </button>
                <button type="button" onClick={() => verschiebe(index, 1)} disabled={gesperrt || index === etappen.length - 1} aria-label={`Etappe ${index + 1} nach unten`} className="px-1 hover:text-gray-900 disabled:opacity-30">
                  ↓
                </button>
                <button type="button" onClick={() => onAenderung(etappen.filter((alt) => alt.id !== etappe.id))} disabled={gesperrt} aria-label={`Etappe ${index + 1} entfernen`} className="px-1 hover:text-red-700 disabled:opacity-30">
                  ✕
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}

      {etappen.length < ETAPPEN_MAX && (
        <form className="flex gap-2" onSubmit={hinzufuegen}>
          <label className="min-w-0 flex-1">
            <span className="sr-only">Neue Etappe</span>
            <input value={neu} onChange={(event) => setNeu(event.target.value)} placeholder="Eigene Etappe ergänzen" className={feld} disabled={gesperrt} />
          </label>
          <button type="submit" disabled={gesperrt || !neu.trim()} className={knopfLeise}>
            Hinzufügen
          </button>
        </form>
      )}
    </div>
  )
}
