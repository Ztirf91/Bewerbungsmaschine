import { useState } from 'react'
import type { BildPunkt, BildStand, BildUrteil } from '../types'
import { BILD_BEREICHE } from '../types'
import { BEREICH_TEXT } from './bild'
import { feld, knopfLeise } from './klassen'

interface Props {
  bild: BildStand
  /** Punkte, die nach diesem Zeitpunkt dazukamen, sind als neu markiert. */
  neuSeit: string | null
  onUrteil: (id: string, urteil: BildUrteil, korrektur?: string) => void
  /** Optional: aus Lebenslauf und Bewerbungen nachschärfen, wenn schon Gespräch oder Text da ist. */
  onAusUnterlagen: () => void
  ausUnterlagenLaeuft: boolean
  gesperrt: boolean
  hatUnterlagen: boolean
}

export function BildVonDir({
  bild,
  neuSeit,
  onUrteil,
  onAusUnterlagen,
  ausUnterlagenLaeuft,
  gesperrt,
  hatUnterlagen,
}: Props) {
  const sichtbar = bild.punkte.filter((punkt) => punkt.urteil !== 'stimmt_nicht')
  const verworfen = bild.punkte.filter((punkt) => punkt.urteil === 'stimmt_nicht')
  const offen = bild.punkte.filter((punkt) => punkt.urteil === 'offen' && punkt.art === 'vermutung').length

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-700">
        {bild.punkte.length === 0
          ? 'Das Bild sammelt Interesse, Können, Antrieb, Rahmen und Grenzen. Es füllt sich im Gespräch – an konkreten Erlebnissen, nicht an einer fertigen Selbsteinschätzung.'
          : offen > 0
            ? `${offen} ${offen === 1 ? 'Vermutung wartet' : 'Vermutungen warten'} auf dein Urteil. Du entscheidest, was stimmt.`
            : 'Das Bild wächst mit dem Gespräch. Bestätigte Punkte bleiben stehen.'}
      </p>

      {bild.punkte.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {BILD_BEREICHE.map((bereich) => {
            const punkte = sichtbar.filter((punkt) => punkt.bereich === bereich)
            return (
              <section key={bereich} className="rounded-lg border border-gray-200 bg-papier/40 p-3">
                <h3 className="font-titel text-base font-semibold text-petrol-dunkel">{BEREICH_TEXT[bereich].name}</h3>
                {punkte.length === 0 ? (
                  <p className="mt-1 text-sm text-gray-500">{BEREICH_TEXT[bereich].leer}</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {punkte.map((punkt) => (
                      <PunktZeile
                        key={punkt.id}
                        punkt={punkt}
                        neu={Boolean(neuSeit && punkt.seit && punkt.seit > neuSeit)}
                        onUrteil={onUrteil}
                        gesperrt={gesperrt}
                      />
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}

      {hatUnterlagen && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAusUnterlagen}
            disabled={gesperrt}
            className={knopfLeise}
            title="Ergänzt Vermutungen aus Lebenslauf und Bewerbungen. Ersetzt nichts, was du schon entschieden hast."
          >
            {ausUnterlagenLaeuft ? 'Die KI liest …' : 'Zusätzlich aus Unterlagen einschätzen'}
          </button>
          <span className="text-xs text-gray-500">Optional. Das Gespräch bleibt die Hauptquelle.</span>
        </div>
      )}

      {verworfen.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-gray-600">Verworfen ({verworfen.length})</summary>
          <ul className="mt-2 space-y-1">
            {verworfen.map((punkt) => (
              <li key={punkt.id} className="flex flex-wrap items-baseline gap-2">
                <span className="text-gray-500 line-through">{punkt.text}</span>
                <button
                  type="button"
                  onClick={() => onUrteil(punkt.id, 'offen')}
                  disabled={gesperrt}
                  className="text-xs text-petrol underline disabled:opacity-50"
                >
                  zurückholen
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

function PunktZeile({
  punkt,
  neu,
  onUrteil,
  gesperrt,
}: {
  punkt: BildPunkt
  neu: boolean
  onUrteil: Props['onUrteil']
  gesperrt: boolean
}) {
  const [korrigiert, setKorrigiert] = useState<string | null>(null)
  const entschieden = punkt.urteil === 'stimmt' || punkt.urteil === 'korrigiert'

  return (
    <li className="rounded-md bg-white p-2 text-sm shadow-xs">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <Kennzeichen punkt={punkt} />
        {neu && <span className="rounded bg-orange/15 px-1.5 text-xs font-medium text-orange-800">neu</span>}
      </div>
      {korrigiert === null ? (
        <p className="mt-1">{punkt.text}</p>
      ) : (
        <div className="mt-1 space-y-2">
          <label className="sr-only" htmlFor={`korrektur-${punkt.id}`}>
            Deine Fassung
          </label>
          <textarea
            id={`korrektur-${punkt.id}`}
            value={korrigiert}
            onChange={(e) => setKorrigiert(e.target.value)}
            rows={2}
            className={feld}
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!korrigiert.trim()}
              onClick={() => {
                onUrteil(punkt.id, 'korrigiert', korrigiert.trim())
                setKorrigiert(null)
              }}
              className="rounded bg-petrol px-2 py-1 text-xs font-medium text-white disabled:opacity-50"
            >
              Übernehmen
            </button>
            <button type="button" onClick={() => setKorrigiert(null)} className="rounded border px-2 py-1 text-xs">
              Abbrechen
            </button>
          </div>
        </div>
      )}
      {punkt.beleg && <p className="mt-1 text-xs text-gray-500">Woraus: {punkt.beleg}</p>}
      {korrigiert === null && (
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {entschieden ? (
            <button
              type="button"
              onClick={() => onUrteil(punkt.id, 'offen')}
              disabled={gesperrt}
              className="text-gray-600 underline disabled:opacity-50"
            >
              Urteil ändern
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onUrteil(punkt.id, 'stimmt')}
                disabled={gesperrt}
                className="rounded border border-petrol px-2 py-0.5 font-medium text-petrol hover:bg-petrol/10 disabled:opacity-50"
              >
                Stimmt
              </button>
              <button
                type="button"
                onClick={() => onUrteil(punkt.id, 'stimmt_nicht')}
                disabled={gesperrt}
                className="rounded border border-gray-300 px-2 py-0.5 hover:bg-gray-50 disabled:opacity-50"
              >
                Stimmt nicht
              </button>
              <button
                type="button"
                onClick={() => setKorrigiert(punkt.text)}
                disabled={gesperrt}
                className="rounded border border-gray-300 px-2 py-0.5 hover:bg-gray-50 disabled:opacity-50"
              >
                Eher so …
              </button>
            </>
          )}
        </div>
      )}
    </li>
  )
}

function Kennzeichen({ punkt }: { punkt: BildPunkt }) {
  if (punkt.urteil === 'korrigiert') return <span className="text-xs font-medium text-petrol">von dir</span>
  if (punkt.urteil === 'stimmt') return <span className="text-xs font-medium text-petrol">bestätigt</span>
  if (punkt.art === 'belegt') return <span className="text-xs font-medium text-gray-600">aus Gespräch</span>
  return <span className="text-xs font-medium text-orange-800">Vermutung</span>
}
