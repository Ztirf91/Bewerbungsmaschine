import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { PassungsKennzeichen } from '../components/Passung'
import { ladeGeschichten } from '../gespraech/daten'
import { Geschichten } from '../gespraech/Geschichten'
import { NachbereitungAbschnitt } from '../gespraech/NachbereitungAbschnitt'
import { Probegespraech } from '../gespraech/Probegespraech'
import { Unterlagen } from '../gespraech/Unterlagen'
import { Vorbereitungsplan } from '../gespraech/Vorbereitungsplan'
import { zeitAusTermin } from '../gespraech/zeitplan'
import { formatiereDatumZeit } from '../lib/datum'
import { ladeGespraeche } from '../lib/supabase'
import type { BewerbungStatus, Geschichte, GespraechKurz } from '../types'

const REITER = [
  { id: 'plan', name: 'Plan' },
  { id: 'ueben', name: 'Üben' },
  { id: 'geschichten', name: 'Beispielgeschichten' },
  { id: 'danach', name: 'Nach dem Gespräch' },
] as const
type Reiter = (typeof REITER)[number]['id']

function rang(status: BewerbungStatus): number {
  if (status === 'Interview') return 0
  if (status === 'Beworben') return 1
  return 2
}

/** Termine zuerst, der früheste oben. Danach Gespräche ohne Termin, dann schon abgeschickte Bewerbungen. */
function sortiere(a: GespraechKurz, b: GespraechKurz): number {
  if (a.interview_termin && b.interview_termin && a.interview_termin !== b.interview_termin) {
    return a.interview_termin < b.interview_termin ? -1 : 1
  }
  if (a.interview_termin && !b.interview_termin) return -1
  if (!a.interview_termin && b.interview_termin) return 1
  return rang(a.status) - rang(b.status)
}

export function GespraechPage() {
  const [liste, setListe] = useState<GespraechKurz[]>([])
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState(false)
  const [gewaehlt, setGewaehlt] = useState<string | null>(null)
  const [geschichten, setGeschichten] = useState<Geschichte[]>([])
  const [geschichtenFehlen, setGeschichtenFehlen] = useState(false)

  useEffect(() => {
    let abgebrochen = false
    Promise.all([ladeGespraeche(), ladeGeschichten()]).then(([{ gespraeche, error }, sammlung]) => {
      if (abgebrochen) return
      setGeschichten(sammlung.geschichten)
      setGeschichtenFehlen(sammlung.fehlt)
      if (error) setFehler(true)
      else {
        const geordnet = [...gespraeche].sort(sortiere)
        setListe(geordnet)
        setGewaehlt(geordnet[0]?.id ?? null)
      }
      setLaedt(false)
    })
    return () => {
      abgebrochen = true
    }
  }, [])

  const aktuell = liste.find((eintrag) => eintrag.id === gewaehlt) ?? null

  function anzeigeGespeichert(id: string, text: string) {
    setListe((alt) => alt.map((eintrag) => (eintrag.id === id ? { ...eintrag, job_text: text } : eintrag)))
  }

  /** Übernimmt gespeicherte Übung oder Nachbereitung in die Liste, damit sie beim Wechsel der Bewerbung nicht verloren wirkt. */
  function aktualisiere(id: string, aenderung: Partial<GespraechKurz>) {
    setListe((alt) => alt.map((eintrag) => (eintrag.id === id ? { ...eintrag, ...aenderung } : eintrag)))
  }

  if (laedt) return <Ladehinweis text="Bewerbungen werden geladen …" />
  if (fehler) {
    return (
      <LadeFehler
        titel="Die Bewerbungen konnten nicht geladen werden."
        text="Vermutlich ist die Internetverbindung unterbrochen. Die Vorbereitung liegt in den Bewerbungen, nichts ist verloren."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Bewerbungsgespräch-Vorbereitung</h1>
        <p className="mt-1 text-gray-600">
          Ein Plan für die Zeit bis zum Termin, ein Probegespräch mit Rückmeldung, deine Beispielgeschichten und die
          Nachbereitung. Alles gefüllt mit deiner Anzeige, deinem Anschreiben und der Analyse.
        </p>
      </div>

      {liste.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white p-8 text-center">
          <p className="mb-2 font-medium">Noch keine Bewerbung</p>
          <p className="text-sm text-gray-600">
            Die Vorbereitung entsteht mit dem Anschreiben. Lege unter{' '}
            <Link to="/neu" className="text-petrol underline">
              Neue Bewerbung
            </Link>{' '}
            einen Entwurf an.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
          <ul className="flex gap-2 overflow-x-auto lg:block lg:space-y-2">
            {liste.map((eintrag) => (
              <li key={eintrag.id} className="shrink-0 lg:shrink">
                <button
                  type="button"
                  onClick={() => setGewaehlt(eintrag.id)}
                  aria-current={eintrag.id === gewaehlt ? 'true' : undefined}
                  className={`w-full rounded-md border px-3 py-2 text-left text-sm ${
                    eintrag.id === gewaehlt ? 'border-petrol bg-petrol/10' : 'border-gray-200 bg-white hover:bg-gray-50'
                  }`}
                >
                  <span className="block font-medium">{eintrag.firma || 'Ohne Firma'}</span>
                  <span className="block text-gray-600">{eintrag.stelle || 'Ohne Stelle'}</span>
                  {eintrag.interview_termin && (
                    <span className="mt-1 block text-xs text-petrol">{formatiereDatumZeit(eintrag.interview_termin)}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {aktuell && (
            <Vorbereitung
              key={aktuell.id}
              eintrag={aktuell}
              onAnzeigeGespeichert={(text) => anzeigeGespeichert(aktuell.id, text)}
              onAenderung={(aenderung) => aktualisiere(aktuell.id, aenderung)}
              geschichten={geschichten}
              geschichtenFehlen={geschichtenFehlen}
              onGeschichten={setGeschichten}
            />
          )}
        </div>
      )}
    </div>
  )
}

interface VorbereitungProps {
  eintrag: GespraechKurz
  onAnzeigeGespeichert: (text: string) => void
  onAenderung: (aenderung: Partial<GespraechKurz>) => void
  geschichten: Geschichte[]
  geschichtenFehlen: boolean
  onGeschichten: (geschichten: Geschichte[]) => void
}

function Vorbereitung({ eintrag, onAnzeigeGespeichert, onAenderung, geschichten, geschichtenFehlen, onGeschichten }: VorbereitungProps) {
  // Ist der Termin vorbei, geht es zuerst um die Nachbereitung.
  const [reiter, setReiter] = useState<Reiter>(() => (zeitAusTermin(eintrag.interview_termin).art === 'vorbei' ? 'danach' : 'plan'))

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">
            {eintrag.firma || 'Ohne Firma'}
            {eintrag.stelle ? ` · ${eintrag.stelle}` : ''}
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            {eintrag.interview_termin
              ? `Termin ${formatiereDatumZeit(eintrag.interview_termin)}`
              : `Status ${eintrag.status}, noch kein Termin`}
            {eintrag.passungsplan?.passung && (
              <>
                {' · Passung '}
                <PassungsKennzeichen passung={eintrag.passungsplan.passung} />
              </>
            )}
          </p>
        </div>
        <Link to={`/bewerbung/${eintrag.id}`} className="text-sm font-medium text-petrol underline">
          Zur Bewerbung
        </Link>
      </div>
      <Unterlagen eintrag={eintrag} onAnzeigeGespeichert={onAnzeigeGespeichert} />

      <div className="flex flex-wrap gap-1 border-b border-gray-200" role="tablist" aria-label="Teile der Vorbereitung">
        {REITER.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={reiter === id}
            onClick={() => setReiter(id)}
            className={[
              '-mb-px border-b-2 px-3 py-2 text-sm font-medium',
              reiter === id ? 'border-petrol text-petrol' : 'border-transparent text-gray-600 hover:text-gray-900',
            ].join(' ')}
          >
            {name}
          </button>
        ))}
      </div>

      {reiter === 'plan' && (
        <>
          {!eintrag.passungsplan && (
            <p className="text-sm text-gray-600">
              Zu dieser Bewerbung gibt es noch keine Analyse. Der Plan gilt trotzdem, nur ohne Vorschläge aus deinem
              Lebenslauf.
            </p>
          )}
          <Vorbereitungsplan eintrag={eintrag} />
        </>
      )}
      {reiter === 'ueben' && (
        <Probegespraech
          eintrag={eintrag}
          geschichten={geschichten}
          onGespeichert={(uebung) => onAenderung({ uebung })}
          onZuGeschichten={() => setReiter('geschichten')}
        />
      )}
      {reiter === 'geschichten' && (
        <Geschichten geschichten={geschichten} tabelleFehlt={geschichtenFehlen} onAenderung={onGeschichten} />
      )}
      {reiter === 'danach' && (
        <NachbereitungAbschnitt eintrag={eintrag} onGespeichert={(nachbereitung) => onAenderung({ nachbereitung })} />
      )}
    </div>
  )
}
