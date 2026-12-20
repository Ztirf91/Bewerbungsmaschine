import { Link } from 'react-router'
import { formatiereDatumZeit } from '../lib/datum'
import type { Rueckmeldung } from '../types'
import { zaehltAlsRueckmeldung } from './kreislaufStand'

function kuerze(text: string): string {
  const sauber = text.trim()
  if (sauber.length <= 240) return sauber
  return `${sauber.slice(0, 240).trimEnd()} …`
}

const RUECKSPRUNG = [
  { id: 'pfade', name: 'Pfad prüfen' },
  { id: 'strategie', name: 'Strategie anpassen' },
  { id: 'ziele', name: 'Noch das richtige Ziel?' },
  { id: 'du', name: 'Wer du bist, hat sich geändert' },
  { id: 'welt', name: 'Die Welt sieht anders aus' },
]

/** Rückmeldung aus Bewerbungen und Gesprächen. Von hier geht es zurück in den Kreislauf. */
export function ErfahrungAbschnitt({ eintraege, fehler }: { eintraege: Rueckmeldung[]; fehler: boolean }) {
  const liste = eintraege.filter(zaehltAlsRueckmeldung)

  return (
    <section id="erfahrung" className="scroll-mt-24 space-y-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-semibold">Erfahrung</h2>
        <p className="mt-1 text-sm text-gray-600">
          Absage, Zusage, Termin, Notiz. Das ist die neue Information. Sie kommt aus den Bewerbungen und aus den
          Gesprächen.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {RUECKSPRUNG.map((sprung) => (
          <a key={sprung.id} href={`#${sprung.id}`} className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50">
            {sprung.name}
          </a>
        ))}
      </div>

      {fehler && (
        <p className="text-sm text-red-800">
          Die Rückmeldungen konnten nicht geladen werden. Die Bewerbungen selbst sind davon unberührt.
        </p>
      )}

      {!fehler && liste.length === 0 && (
        <div className="rounded-lg border border-dashed border-gray-300 p-4 text-sm text-gray-600">
          <p>Noch keine Rückmeldung. Die entsteht, sobald du dich bewirbst oder ein Gespräch hast.</p>
          <p className="mt-2">
            <Link to="/stellensuche" className="font-medium text-petrol underline">
              Stellensuche
            </Link>
            {' · '}
            <Link to="/neu" className="font-medium text-petrol underline">
              Neue Bewerbung
            </Link>
          </p>
        </div>
      )}

      {liste.length > 0 && (
        <ul className="space-y-3">
          {liste.map((eintrag) => (
            <li key={eintrag.id} className="rounded-md border border-gray-200 p-3 text-sm">
              <p className="font-medium">
                {eintrag.firma || 'Ohne Firma'}
                {eintrag.stelle ? ` · ${eintrag.stelle}` : ''}
              </p>
              <p className="mt-1 text-gray-600">
                {eintrag.status}
                {eintrag.interview_termin ? ` · Termin ${formatiereDatumZeit(eintrag.interview_termin)}` : ''}
                {eintrag.aktualisiert_am ? ` · geändert ${formatiereDatumZeit(eintrag.aktualisiert_am)}` : ''}
              </p>
              {eintrag.naechster_schritt && <p className="mt-1">{eintrag.naechster_schritt}</p>}
              {eintrag.notizen?.trim() && <p className="mt-1 text-gray-700">{kuerze(eintrag.notizen)}</p>}
              <p className="mt-2">
                <Link to={`/bewerbung/${eintrag.id}`} className="font-medium text-petrol underline">
                  Zur Bewerbung
                </Link>
                {(eintrag.status === 'Interview' || eintrag.status === 'Beworben' || eintrag.interview_termin) && (
                  <>
                    {' · '}
                    <Link to="/gespraech" className="font-medium text-petrol underline">
                      Gesprächsvorbereitung
                    </Link>
                  </>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
