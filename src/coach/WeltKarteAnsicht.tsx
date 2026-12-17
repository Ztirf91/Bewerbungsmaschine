import { useState, type ReactNode } from 'react'
import { formatiereDatum } from '../lib/datum'
import type { Idee } from '../types'
import { feld, knopf, knopfLeise } from './klassen'

interface Props {
  idee: Idee
  onErstellen: (gelernt: string) => void
  onGelerntSpeichern: (gelernt: string) => void
  arbeitet: boolean
  speichert: boolean
  gesperrt: boolean
}

export function WeltKarteAnsicht({ idee, onErstellen, onGelerntSpeichern, arbeitet, speichert, gesperrt }: Props) {
  const karte = idee.welt_karte ?? null
  const [gelernt, setGelernt] = useState(karte?.gelernt ?? '')
  const geaendert = gelernt.trim() !== (karte?.gelernt ?? '').trim()
  const feldId = `gelernt-${idee.id}`

  return (
    <article className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-titel text-lg font-semibold text-petrol-dunkel">{idee.titel}</h3>
        {karte && (
          <span className="text-xs text-gray-500">
            Einschätzung der KI{karte.erstellt_am ? ` vom ${formatiereDatum(karte.erstellt_am)}` : ''}
          </span>
        )}
      </div>

      {!karte ? (
        <div className="space-y-2 text-sm">
          <p className="text-gray-700">
            Noch keine Karte. Die KI beschreibt, wo hier Bedarf ist, was die Arbeit im Alltag verlangt, wie man
            hineinkommt, was sich ändert und was du selbst herausfinden solltest.
          </p>
          <button type="button" onClick={() => onErstellen(gelernt)} disabled={gesperrt} className={knopf}>
            {arbeitet ? 'Die KI zeichnet …' : 'Weltkarte erstellen lassen'}
          </button>
        </div>
      ) : (
        <div className="grid gap-3 text-sm md:grid-cols-2">
          <Feld titel="Welchen Bedarf die Arbeit deckt – und was der Alltag verlangt">
            <p>{karte.alltag}</p>
          </Feld>
          <Feld titel="Wie man hineinkommt">
            <ul className="list-disc space-y-1 pl-5">
              {karte.einstieg.map((weg, index) => (
                <li key={index}>{weg}</li>
              ))}
            </ul>
          </Feld>
          {karte.wandel && (
            <Feld titel="Was sich gerade ändert">
              <p>{karte.wandel}</p>
            </Feld>
          )}
          {karte.aus_rueckmeldungen && (
            <Feld titel="Was deine Bewerbungen zeigen">
              <p>{karte.aus_rueckmeldungen}</p>
            </Feld>
          )}
          <Feld titel="Was unklar ist, und wie du es herausfindest" breit>
            <ul className="space-y-2">
              {karte.unklar.map((punkt, index) => (
                <li key={index}>
                  <p className="font-medium">{punkt.frage}</p>
                  <p className="text-gray-700">{punkt.test}</p>
                </li>
              ))}
            </ul>
          </Feld>
          {karte.pruefen.length > 0 && (
            <p className="text-xs text-gray-600 md:col-span-2">
              Die KI kennt keinen aktuellen Arbeitsmarkt. Prüfen bei: {karte.pruefen.join(' · ')}
            </p>
          )}
        </div>
      )}

      <div className="space-y-2 border-t border-gray-100 pt-3">
        <label htmlFor={feldId} className="block text-sm font-medium">
          Was du selbst herausgefunden hast
        </label>
        <textarea
          id={feldId}
          value={gelernt}
          onChange={(e) => setGelernt(e.target.value)}
          rows={3}
          maxLength={3000}
          placeholder="Aus Gesprächen mit Leuten aus dem Feld, aus Anzeigen, aus Probetagen …"
          className={feld}
          disabled={gesperrt}
        />
        {karte && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onErstellen(gelernt)}
              disabled={gesperrt || !gelernt.trim()}
              className={knopf}
              title="Die KI arbeitet dein Gelerntes und neue Rückmeldungen in die Karte ein."
            >
              {arbeitet ? 'Die KI zeichnet …' : 'Karte damit aktualisieren'}
            </button>
            <button
              type="button"
              onClick={() => onGelerntSpeichern(gelernt)}
              disabled={gesperrt || !geaendert}
              className={knopfLeise}
            >
              {speichert ? 'Wird gespeichert …' : 'Nur speichern'}
            </button>
          </div>
        )}
      </div>
    </article>
  )
}

function Feld({ titel, children, breit }: { titel: string; children: ReactNode; breit?: boolean }) {
  return (
    <section className={`rounded-md bg-gray-50 p-3 ${breit ? 'md:col-span-2' : ''}`}>
      <h4 className="mb-1 font-semibold">{titel}</h4>
      {children}
    </section>
  )
}
