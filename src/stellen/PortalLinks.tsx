import { useState } from 'react'
import { PORTALE } from './portale'

const auswahl = 'rounded-md border border-gray-300 bg-white px-2 py-1 text-sm'

/**
 * Fertige Suchlinks zu den großen Portalen. Die App sucht dort nicht selbst, weil die Portale das nicht
 * zulassen. Sie öffnet deren Suche mit Begriff und Ort, die Person sieht die Treffer dort.
 */
export function PortalLinks({ begriffe, orte, umkreis }: { begriffe: string[]; orte: string[]; umkreis: number }) {
  const [begriffWahl, setBegriffWahl] = useState('')
  const [ortWahl, setOrtWahl] = useState('')
  const begriff = begriffe.includes(begriffWahl) ? begriffWahl : (begriffe[0] ?? '')
  const ort = orte.includes(ortWahl) ? ortWahl : (orte[0] ?? '')

  return (
    <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
      <div>
        <h2 className="text-lg font-semibold">Auf den großen Portalen weitersuchen</h2>
        <p className="mt-1 text-sm text-gray-600">
          StepStone, Indeed, LinkedIn und XING lassen fremde Programme nicht in ihren Anzeigen suchen. Ein Klick öffnet
          deshalb ihre eigene Suche, schon mit deinem Begriff und Ort. Findest du dort etwas, kopier den Anzeigentext in
          „Neue Bewerbung“.
        </p>
      </div>

      {begriffe.length === 0 ? (
        <p className="text-sm text-gray-500">Trag oben einen Suchbegriff ein, dann erscheinen hier die Links.</p>
      ) : (
        <>
          {(begriffe.length > 1 || orte.length > 1) && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-gray-600">Suchen nach</span>
              {begriffe.length > 1 ? (
                <select value={begriff} onChange={(event) => setBegriffWahl(event.target.value)} className={auswahl} aria-label="Suchbegriff für die Portale">
                  {begriffe.map((eintrag) => (
                    <option key={eintrag}>{eintrag}</option>
                  ))}
                </select>
              ) : (
                <span className="font-medium">{begriff}</span>
              )}
              {orte.length > 1 && (
                <>
                  <span className="text-gray-600">in</span>
                  <select value={ort} onChange={(event) => setOrtWahl(event.target.value)} className={auswahl} aria-label="Ort für die Portale">
                    {orte.map((eintrag) => (
                      <option key={eintrag}>{eintrag}</option>
                    ))}
                  </select>
                </>
              )}
            </div>
          )}
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {PORTALE.map((portal) => (
              <li key={portal.id}>
                <a
                  href={portal.link(begriff, ort, umkreis)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-full items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2.5 hover:border-petrol hover:bg-petrol-hell/40"
                >
                  <span className="min-w-0">
                    <span className="block font-medium text-petrol-dunkel">{portal.name}</span>
                    <span className="block text-xs text-gray-600">{portal.hinweis}</span>
                  </span>
                  <span aria-hidden="true" className="text-petrol">
                    ↗
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500">
            „{begriff}“{ort ? ` in ${ort}` : ', deutschlandweit'}. Die Links öffnen sich in einem neuen Fenster.
          </p>
        </>
      )}
    </section>
  )
}
