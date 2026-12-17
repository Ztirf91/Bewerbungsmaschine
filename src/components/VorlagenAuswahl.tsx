import { VORLAGEN } from '../lib/lebenslaufVorlagen'
import { LEBENSLAUF_VORLAGEN, type LebenslaufVorlage } from '../types'

/** Kleine Skizze je Vorlage: Kopf, Profilzeilen, Abschnitte. Nur Andeutung, die echte Vorschau steht darunter. */
function Skizze({ vorlage }: { vorlage: LebenslaufVorlage }) {
  const farbe = VORLAGEN[vorlage].akzent
  const zeile = 'h-1 rounded-full bg-gray-300'
  if (vorlage === 'zweispaltig') {
    return (
      <div className="flex h-20 overflow-hidden rounded border border-gray-200 bg-white">
        <div className="w-1/3 space-y-1 p-1.5" style={{ backgroundColor: '#e3f0ee' }}>
          <div className="h-1.5 rounded-full" style={{ backgroundColor: farbe }} />
          <div className={zeile} />
          <div className={zeile} />
        </div>
        <div className="flex-1 space-y-1 p-1.5">
          <div className="h-1 w-1/3 rounded-full" style={{ backgroundColor: farbe }} />
          <div className={zeile} />
          <div className={`${zeile} w-4/5`} />
          <div className="mt-2 h-1 w-1/3 rounded-full" style={{ backgroundColor: farbe }} />
          <div className={zeile} />
        </div>
      </div>
    )
  }
  const mitte = vorlage === 'elegant'
  return (
    <div className="h-20 space-y-1 overflow-hidden rounded border border-gray-200 bg-white">
      <div className={vorlage === 'modern' ? 'space-y-1 p-1.5' : 'space-y-1 px-1.5 pt-1.5'} style={vorlage === 'modern' ? { backgroundColor: farbe } : undefined}>
        <div
          className={`h-1.5 w-1/2 rounded-full ${mitte ? 'mx-auto' : ''}`}
          style={{ backgroundColor: vorlage === 'modern' ? '#fff' : farbe }}
        />
      </div>
      <div className="space-y-1 px-1.5">
        <div className={`${zeile} ${mitte ? 'mx-auto w-4/5' : ''}`} />
        <div className={`${zeile} ${mitte ? 'mx-auto w-3/5' : 'w-4/5'}`} />
        <div className={`mt-2 h-1 w-1/3 rounded-full ${mitte ? 'mx-auto' : ''}`} style={{ backgroundColor: farbe }} />
        {vorlage === 'zeitleiste' ? (
          <div className="flex gap-1">
            <div className="h-1 w-1/4 rounded-full bg-gray-400" />
            <div className={`${zeile} flex-1`} />
          </div>
        ) : (
          <div className={zeile} />
        )}
      </div>
    </div>
  )
}

export function VorlagenAuswahl({
  wert,
  onWahl,
  gesperrt,
}: {
  wert: LebenslaufVorlage
  onWahl: (vorlage: LebenslaufVorlage) => void
  gesperrt: boolean
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Design</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {LEBENSLAUF_VORLAGEN.map((vorlage) => (
          <label
            key={vorlage}
            className={`cursor-pointer rounded-lg border p-2 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-petrol ${
              wert === vorlage ? 'border-petrol bg-petrol-hell' : 'border-gray-200 bg-white hover:border-petrol/50'
            } ${gesperrt ? 'cursor-not-allowed opacity-60' : ''}`}
          >
            <input
              type="radio"
              name="lebenslauf-vorlage"
              value={vorlage}
              checked={wert === vorlage}
              disabled={gesperrt}
              onChange={() => onWahl(vorlage)}
              className="sr-only"
            />
            <Skizze vorlage={vorlage} />
            <span className="mt-2 block font-medium">{VORLAGEN[vorlage].name}</span>
            <span className="block text-xs text-gray-600">{VORLAGEN[vorlage].beschreibung}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
