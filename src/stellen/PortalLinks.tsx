import { useState } from 'react'
import { PORTALE } from './portale'

const auswahl = 'min-h-11 max-w-full rounded-md border border-gray-300 bg-white px-2 py-1 text-sm'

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
        <h2 className="text-lg font-semibold">Direkt bei Jobportalen suchen</h2>
        <p className="mt-1 max-w-prose text-sm leading-relaxed text-gray-700">
          Die Links öffnen eine Suche mit deinen Angaben. Wenn du eine Stelle findest, kopiere den Anzeigentext in „Neue Bewerbung“.
        </p>
      </div>

      {begriffe.length === 0 ? (
        <p className="text-sm text-gray-500">Gib oben einen Suchbegriff für die Direktlinks ein.</p>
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
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {PORTALE.map((portal) => (
              <li key={portal.id}>
                <a
                  href={portal.link(begriff, ort, umkreis)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-full items-center justify-between gap-3 border-b border-tinte/15 py-3 hover:border-petrol hover:bg-petrol-hell/40"
                >
                  <span className="min-w-0">
                    <span className="block font-medium text-petrol-dunkel">{portal.name}</span>
                    <span className="block text-sm text-gray-600">{portal.hinweis}</span>
                  </span>
                  <span aria-hidden="true" className="text-petrol">
                    ↗
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <p className="text-sm text-gray-500">
            „{begriff}“{ort ? ` in ${ort}` : ', deutschlandweit'}. Die Links öffnen sich in einem neuen Fenster.
          </p>
        </>
      )}
    </section>
  )
}
