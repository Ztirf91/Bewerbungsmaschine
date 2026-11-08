import { formatiereDatumZeit } from '../../lib/datum'
import type { VerlaufEintrag } from '../../types'

/** Alle Statuswechsel dieser Bewerbung (schreibt die Datenbank selbst per Trigger). */
export function VerlaufListe({ verlauf }: { verlauf: VerlaufEintrag[] }) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 text-sm">
      <h2 className="mb-2 text-lg font-semibold">Verlauf</h2>
      {verlauf.length === 0 ? (
        <p className="text-gray-500">Noch keine Einträge.</p>
      ) : (
        <ol className="space-y-1">
          {verlauf.map((e) => (
            <li key={e.id} className="flex flex-wrap gap-x-2">
              <span className="text-gray-500">{formatiereDatumZeit(e.geaendert_am)}</span>
              <span>{e.status_alt ? `${e.status_alt} → ${e.status_neu}` : `angelegt als ${e.status_neu}`}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
