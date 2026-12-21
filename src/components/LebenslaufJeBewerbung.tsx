import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ladeLebenslaufFassungen, type LebenslaufFassungZeile } from '../lib/supabase'

/**
 * Zeigt auf der Lebenslauf-Seite, wie der Lebenslauf mit den Bewerbungen zusammenhängt:
 * Je Bewerbung gibt es eine eigene Fassung, in der nur der Profiltext oben auf die Stelle zugeschnitten ist.
 * Stationen, Ausbildung und Kenntnisse kommen immer aus der Fassung auf dieser Seite.
 */
export function LebenslaufJeBewerbung() {
  const [zeilen, setZeilen] = useState<LebenslaufFassungZeile[] | null>(null)

  useEffect(() => {
    let abgebrochen = false
    ladeLebenslaufFassungen().then(({ zeilen: geladen }) => {
      if (!abgebrochen) setZeilen(geladen)
    })
    return () => {
      abgebrochen = true
    }
  }, [])

  return (
    <section id="je-bewerbung" className="space-y-3 rounded-2xl border border-petrol/10 bg-white p-4 sm:p-5">
      <div>
        <h2 className="font-titel text-2xl text-tinte">Lebenslauf je Bewerbung</h2>
        <p className="mt-1 text-sm text-gray-600">
          Für jede Bewerbung kann der Profiltext oben im Lebenslauf auf die Stelle zugeschnitten werden. Alles andere
          bleibt, wie du es hier gesetzt hast. Die angepasste Fassung gehört zur Bewerbung und lässt sich dort als PDF
          speichern.
        </p>
      </div>

      {zeilen === null ? (
        <p className="text-sm text-gray-600">Bewerbungen werden geladen …</p>
      ) : zeilen.length === 0 ? (
        <p className="text-sm text-gray-600">
          Noch keine Bewerbung mit Stellenanzeige. Leg eine unter{' '}
          <Link to="/neu" className="text-petrol underline">
            Neue Bewerbung
          </Link>{' '}
          an, dann erscheint sie hier.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {zeilen.map((zeile) => (
            <li key={zeile.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {zeile.firma} <span className="font-normal text-gray-600">· {zeile.stelle}</span>
                </p>
                {zeile.profiltext ? (
                  <p className="mt-1 line-clamp-2 text-gray-700">
                    <span className="mr-1.5 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-900">angepasst</span>
                    {zeile.profiltext}
                  </p>
                ) : (
                  <p className="mt-1 text-gray-600">
                    <span className="mr-1.5 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">noch nicht angepasst</span>
                    Es gilt der Profiltext von dieser Seite.
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link to={`/bewerbung/${zeile.id}#lebenslauf`} className="font-medium text-petrol underline">
                  {zeile.profiltext ? 'Ändern' : 'Auf die Stelle zuschneiden'}
                </Link>
                {zeile.profiltext && (
                  <a href={`/bewerbung/${zeile.id}/lebenslauf`} target="_blank" rel="noopener noreferrer" className="font-medium text-petrol underline">
                    PDF ↗
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
