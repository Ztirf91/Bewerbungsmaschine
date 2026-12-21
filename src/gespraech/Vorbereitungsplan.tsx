import { useState } from 'react'
import type { GespraechKurz } from '../types'
import { SchrittDetails } from './SchrittDetails'
import {
  PHASEN,
  ZEITRAEUME,
  ZEITRAUM_TEXT,
  phasenName,
  schrittText,
  schritteFuer,
  zeitAusTermin,
  type Zeitraum,
} from './zeitplan'

// Erledigte Schritte liegen nur in diesem Browser. Gespeichert werden ausschließlich die Kürzel der Schritte.
const speicherSchluessel = (id: string) => `gespraech-erledigt:${id}`

function ladeErledigt(id: string): string[] {
  try {
    const roh: unknown = JSON.parse(localStorage.getItem(speicherSchluessel(id)) ?? '[]')
    return Array.isArray(roh) ? roh.filter((wert): wert is string => typeof wert === 'string') : []
  } catch {
    return []
  }
}

export function Vorbereitungsplan({ eintrag }: { eintrag: GespraechKurz }) {
  const zeit = zeitAusTermin(eintrag.interview_termin)
  const [gewaehlt, setGewaehlt] = useState<Zeitraum | null>(null)
  const zeitraum: Zeitraum = gewaehlt ?? (zeit.art === 'zeitraum' ? zeit.zeitraum : 'tage')
  const [nurHier, setNurHier] = useState(false)
  const [erledigt, setErledigt] = useState<string[]>(() => ladeErledigt(eintrag.id))

  const schritte = schritteFuer(zeitraum)
  const fertig = schritte.filter((schritt) => erledigt.includes(schritt.id)).length

  function umschalten(schrittId: string) {
    const neu = erledigt.includes(schrittId) ? erledigt.filter((id) => id !== schrittId) : [...erledigt, schrittId]
    setErledigt(neu)
    try {
      localStorage.setItem(speicherSchluessel(eintrag.id), JSON.stringify(neu))
      setNurHier(false)
    } catch {
      setNurHier(true)
    }
  }

  return (
    <div className="space-y-4">
      <fieldset className="rounded-lg border border-gray-200 bg-white p-4 text-sm">
        <legend className="px-1 font-semibold">Wie viel Zeit hast du bis zum Gespräch?</legend>
        <p className="mb-3 text-gray-600">
          {zeit.art === 'zeitraum'
            ? `Laut Termin ${zeit.tage === 0 ? 'heute' : zeit.tage === 1 ? 'morgen' : `in ${zeit.tage} Tagen`}. Du kannst trotzdem einen anderen Zeitraum wählen.`
            : zeit.art === 'vorbei'
              ? 'Der eingetragene Termin ist vorbei. Halte unten fest, wie es lief, oder trag in der Bewerbung den nächsten Termin ein.'
              : 'Noch kein Termin eingetragen. Trag ihn in der Bewerbung ein, dann wählt die App den Zeitraum selbst.'}
        </p>
        <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
          {ZEITRAEUME.map((wert) => (
            <label
              key={wert}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-2 py-2 sm:px-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-petrol ${
                wert === zeitraum ? 'border-petrol bg-petrol/10' : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <input
                type="radio"
                name={`zeitraum-${eintrag.id}`}
                value={wert}
                checked={wert === zeitraum}
                onChange={() => setGewaehlt(wert)}
                className="size-4 shrink-0 accent-petrol"
              />
              <span className="block font-medium">{ZEITRAUM_TEXT[wert].name}</span>
            </label>
          ))}
        </div>
        <p className="mt-3">{ZEITRAUM_TEXT[zeitraum].umfang}</p>
      </fieldset>

      <div className="space-y-2 py-2 text-sm text-gray-600">
        <p role="status">
          <span className="font-medium text-petrol-dunkel">{fertig} von {schritte.length} Schritten erledigt</span>
          {nurHier ? ' · Die Häkchen bleiben nur bis zum Neuladen erhalten.' : ' · Häkchen gelten nur in diesem Browser.'}
        </p>
        <progress value={fertig} max={schritte.length} aria-label="Erledigte Schritte" className="block h-2 w-full accent-petrol" />
      </div>

      {PHASEN.map((phase) => {
        const inPhase = schritte.filter((schritt) => schritt.phase === phase)
        if (inPhase.length === 0) return null
        return (
          <section key={phase} className="space-y-2">
            <h3 className="font-titel text-xl font-medium text-petrol-dunkel">{phasenName(phase, zeitraum)}</h3>
            <ol className="divide-y divide-tinte/15 border-t border-tinte/15">
              {inPhase.map((schritt) => {
                const istErledigt = erledigt.includes(schritt.id)
                const feldId = `schritt-${eintrag.id}-${schritt.id}`
                return (
                  <li key={schritt.id} className="py-3 text-sm leading-relaxed">
                    <div className="flex items-start gap-3">
                      <input
                        id={feldId}
                        type="checkbox"
                        checked={istErledigt}
                        onChange={() => umschalten(schritt.id)}
                        className="mt-2 size-5 shrink-0 accent-petrol"
                      />
                      <div className="min-w-0 flex-1">
                        <label htmlFor={feldId} className="flex min-h-11 cursor-pointer flex-wrap items-baseline pt-2 justify-between gap-x-3">
                          <span className={`font-semibold ${istErledigt ? 'text-gray-500 line-through' : ''}`}>
                            {schritt.titel}
                          </span>
                          <span className="text-sm text-gray-600">{schritt.dauer[zeitraum]}</span>
                        </label>
                        {!istErledigt && (
                          <>
                            <p className="mb-2 max-w-prose text-gray-700">{schrittText(schritt, zeitraum)}</p>
                            {schritt.inhalt && <SchrittDetails inhalt={schritt.inhalt} eintrag={eintrag} zeitraum={zeitraum} />}
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}
    </div>
  )
}
