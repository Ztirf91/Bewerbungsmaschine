import { LebenslaufBlatt } from './LebenslaufBlatt'
import { BEISPIEL_KONTAKT, BEISPIEL_LEBENSLAUF, BEISPIEL_NAME, VORLAGEN } from '../lib/lebenslaufVorlagen'
import { LEBENSLAUF_VORLAGEN, type LebenslaufVorlage } from '../types'

export function VorlagenAuswahl({
  wert,
  onWahl,
  gesperrt,
  fotoUrl,
  farbe,
}: {
  wert: LebenslaufVorlage
  onWahl: (vorlage: LebenslaufVorlage) => void
  gesperrt: boolean
  fotoUrl?: string | null
  /** Selbst gewählte Farbe: Die kleinen Vorschauen zeigen sie gleich mit. */
  farbe?: string
}) {
  return (
    <fieldset>
      <legend className="sr-only">Format wählen</legend>
      <h2 className="mb-3 font-titel text-2xl text-tinte">Gestaltung</h2>
      <div className="grid grid-cols-2 gap-2 min-[450px]:grid-cols-3 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5">
        {LEBENSLAUF_VORLAGEN.map((vorlage) => {
          const aktiv = wert === vorlage
          return (
            <label
              key={vorlage}
              className={`min-w-0 cursor-pointer overflow-hidden rounded-md border bg-white text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-petrol ${
                aktiv ? 'border-petrol ring-2 ring-petrol/25' : 'border-gray-200 hover:border-petrol'
              } ${gesperrt ? 'cursor-not-allowed opacity-60' : ''}`}
            >
              <input
                type="radio"
                name="lebenslauf-vorlage"
                value={vorlage}
                checked={aktiv}
                disabled={gesperrt}
                onChange={() => onWahl(vorlage)}
                className="sr-only"
              />
              <div className="cv-karte-vorschau cv-miniatur" aria-hidden="true">
                <LebenslaufBlatt
                  name={BEISPIEL_NAME}
                  kontakt={BEISPIEL_KONTAKT}
                  dokument={{ ...BEISPIEL_LEBENSLAUF, vorlage, ...(farbe ? { farbe } : {}) }}
                  fotoUrl={fotoUrl}
                />
              </div>
              <span className={`block px-1 py-2 text-center text-xs font-medium ${aktiv ? 'bg-petrol text-white' : 'text-tinte'}`}>
                {VORLAGEN[vorlage].name}
              </span>
            </label>
          )
        })}
      </div>
      <p className="mt-2 text-sm text-gray-600">{VORLAGEN[wert].beschreibung}</p>
    </fieldset>
  )
}
