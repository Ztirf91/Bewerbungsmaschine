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
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-petrol uppercase">Schritt 2</p>
          <h2 className="mt-1 font-titel text-2xl text-tinte">Format wählen</h2>
        </div>
        <p className="max-w-sm text-sm text-gray-600">Fünf Gestaltungen. Eine anklicken, darunter liegt das ganze Blatt.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {LEBENSLAUF_VORLAGEN.map((vorlage) => {
          const aktiv = wert === vorlage
          return (
            <label
              key={vorlage}
              className={`group cursor-pointer overflow-hidden rounded-2xl border bg-white text-sm shadow-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-petrol ${
                aktiv ? 'border-petrol ring-2 ring-petrol/25' : 'border-gray-200 hover:-translate-y-0.5 hover:border-petrol/40 hover:shadow-md'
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
              <div className="cv-karte-vorschau" aria-hidden="true">
                <LebenslaufBlatt
                  name={BEISPIEL_NAME}
                  kontakt={BEISPIEL_KONTAKT}
                  dokument={{ ...BEISPIEL_LEBENSLAUF, vorlage, ...(farbe ? { farbe } : {}) }}
                  fotoUrl={fotoUrl}
                />
              </div>
              <span className="block px-3 pt-2 font-medium text-tinte">{VORLAGEN[vorlage].name}</span>
              <span className="block px-3 pb-3 text-xs leading-snug text-gray-600">{VORLAGEN[vorlage].beschreibung}</span>
              {aktiv && <span className="mb-3 ml-3 inline-block rounded-full bg-petrol px-2 py-0.5 text-[11px] font-medium text-white">Gewählt</span>}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
