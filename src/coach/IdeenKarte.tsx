import { useState } from 'react'
import type { Idee, IdeeAenderung, IdeeStatus, Strecke } from '../types'
import { STRECKE_WERTE } from '../types'
import { STRECKE_NAME } from './beschriftung'
import { feld, knopf, knopfLeise } from './klassen'
import { StreckeAnzeige } from './StreckeAnzeige'

interface IdeenKarteProps {
  idee: Idee
  onSpeichern: (aenderung: IdeeAenderung) => void
  speichert: boolean
  gesperrt: boolean
  kennzeichen?: string
  /** Direkt als Pfad festlegen, mit den Angaben aus der Karte. Fehlt, wenn die Obergrenze erreicht ist. */
  onFestlegen?: (aenderung: IdeeAenderung) => void
}

export function IdeenKarte({ idee, onSpeichern, speichert, gesperrt, kennzeichen, onFestlegen }: IdeenKarteProps) {
  const [stern, setStern] = useState(idee.stern_satz)
  const [strecke, setStrecke] = useState<Strecke>(idee.strecke)
  const [blick, setBlick] = useState(idee.naechster_blick)
  const geaendert = stern !== idee.stern_satz || strecke !== idee.strecke || blick !== idee.naechster_blick
  const blockiert = speichert || gesperrt

  function speichern(status: IdeeStatus) {
    if (!stern.trim()) return
    onSpeichern({ status, stern_satz: stern.trim(), strecke, naechster_blick: blick.trim() })
  }

  return (
    <article className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
      {kennzeichen && <p className="text-xs font-medium text-petrol">{kennzeichen}</p>}
      <h3 className="text-lg font-semibold">{idee.titel}</h3>
      <StreckeAnzeige wert={strecke} />
      <p className="text-sm">
        <span className="font-medium">Punkt A. </span>
        {idee.a_satz}
      </p>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Stern</span>
        <textarea value={stern} onChange={(e) => setStern(e.target.value)} rows={2} className={feld} disabled={blockiert} />
        {!stern.trim() && <span className="mt-1 block text-xs text-red-700">Der Stern braucht einen Satz.</span>}
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Strecke</span>
        <select
          value={strecke}
          onChange={(e) => setStrecke(e.target.value as Strecke)}
          className={feld}
          disabled={blockiert}
        >
          {STRECKE_WERTE.map((wert) => (
            <option key={wert} value={wert}>
              {STRECKE_NAME[wert]}
            </option>
          ))}
        </select>
      </label>
      <p className="text-sm">
        <span className="font-medium">Warum diese Länge. </span>
        {idee.weil}
      </p>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Nächster Blick</span>
        <textarea value={blick} onChange={(e) => setBlick(e.target.value)} rows={2} className={feld} disabled={blockiert} />
      </label>
      <p className="text-sm">
        <span className="font-medium">Welt. </span>
        {idee.welt_satz}
      </p>
      {!idee.pfad_seit && (
        <p className="text-xs text-gray-600">
          Ein Pfad ist ein Ziel, auf das du dich jetzt bewirbst: Er erscheint in der Stellensuche und im Tracker. Du kannst
          ihn jederzeit wieder lösen.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {geaendert && (
          <button type="button" onClick={() => speichern(idee.status)} disabled={blockiert || !stern.trim()} className={knopf}>
            {speichert ? 'Wird gespeichert …' : 'Speichern'}
          </button>
        )}
        {!idee.pfad_seit && onFestlegen && (
          <button
            type="button"
            onClick={() => onFestlegen({ status: 'erforschen', stern_satz: stern.trim(), strecke, naechster_blick: blick.trim() })}
            disabled={blockiert || !stern.trim()}
            className={knopf}
          >
            Als Pfad festlegen
          </button>
        )}
        {idee.status !== 'erforschen' && (
          <button type="button" onClick={() => speichern('erforschen')} disabled={blockiert || !stern.trim()} className={knopfLeise}>
            Erst nur merken
          </button>
        )}
        {idee.status !== 'zurueckgestellt' && (
          <button type="button" onClick={() => speichern('zurueckgestellt')} disabled={blockiert || !stern.trim()} className={knopfLeise}>
            Zurückstellen
          </button>
        )}
        {idee.status !== 'vorschlag' && (
          <button type="button" onClick={() => speichern('vorschlag')} disabled={blockiert || !stern.trim()} className={knopfLeise}>
            Wieder zu den Vorschlägen
          </button>
        )}
      </div>
    </article>
  )
}
