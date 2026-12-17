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
  const [erledigt, setErledigt] = useState<string[]>(() => ladeErledigt(eintrag.id))

  const schritte = schritteFuer(zeitraum)
  const fertig = schritte.filter((schritt) => erledigt.includes(schritt.id)).length

  function umschalten(schrittId: string) {
    const neu = erledigt.includes(schrittId) ? erledigt.filter((id) => id !== schrittId) : [...erledigt, schrittId]
    setErledigt(neu)
    try {
      localStorage.setItem(speicherSchluessel(eintrag.id), JSON.stringify(neu))
    } catch {
      // Ohne Speicher (privates Fenster) gilt der Haken nur bis zum Neuladen.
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
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {ZEITRAEUME.map((wert) => (
            <label
              key={wert}
              className={`cursor-pointer rounded-md border px-3 py-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-petrol ${
                wert === zeitraum ? 'border-petrol bg-petrol/10' : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <input
                type="radio"
                name={`zeitraum-${eintrag.id}`}
                value={wert}
                checked={wert === zeitraum}
                onChange={() => setGewaehlt(wert)}
                className="sr-only"
              />
              <span className="block font-medium">{ZEITRAUM_TEXT[wert].name}</span>
            </label>
          ))}
        </div>
        <p className="mt-3">{ZEITRAUM_TEXT[zeitraum].umfang}</p>
      </fieldset>

      <p className="text-sm text-gray-600" aria-live="polite">
        {fertig} von {schritte.length} Schritten erledigt
      </p>

      {PHASEN.map((phase) => {
        const inPhase = schritte.filter((schritt) => schritt.phase === phase)
        if (inPhase.length === 0) return null
        return (
          <section key={phase} className="space-y-2">
            <h3 className="font-titel text-lg font-semibold text-petrol-dunkel">{phasenName(phase, zeitraum)}</h3>
            <ol className="space-y-2">
              {inPhase.map((schritt) => {
                const istErledigt = erledigt.includes(schritt.id)
                const feldId = `schritt-${eintrag.id}-${schritt.id}`
                return (
                  <li
                    key={schritt.id}
                    className={`rounded-lg border bg-white p-4 text-sm ${istErledigt ? 'border-petrol/40' : 'border-gray-200'}`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        id={feldId}
                        type="checkbox"
                        checked={istErledigt}
                        onChange={() => umschalten(schritt.id)}
                        className="mt-1 size-4 shrink-0 accent-petrol"
                      />
                      <div className="min-w-0 flex-1 space-y-2">
                        <label htmlFor={feldId} className="flex cursor-pointer flex-wrap items-baseline justify-between gap-x-3">
                          <span className={`font-semibold ${istErledigt ? 'text-gray-500 line-through' : ''}`}>
                            {schritt.titel}
                          </span>
                          <span className="text-xs text-gray-500">{schritt.dauer[zeitraum]}</span>
                        </label>
                        {!istErledigt && (
                          <>
                            <p className="text-gray-700">{schrittText(schritt, zeitraum)}</p>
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
