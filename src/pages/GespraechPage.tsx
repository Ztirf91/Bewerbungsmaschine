import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Bereichsreiter } from '../coach/Bereichsreiter'
import { feld } from '../coach/klassen'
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
  { id: 'geschichten', name: 'Beispiele' },
  { id: 'danach', name: 'Rückblick' },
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
  const [suche, setSuche] = useSearchParams()
  const gewaehlt = suche.get('bewerbung')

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
      }
      setLaedt(false)
    })
    return () => {
      abgebrochen = true
    }
  }, [])

  const auswahl = liste.find((eintrag) => eintrag.id === gewaehlt)
  const aktuell = auswahl ?? liste[0]

  function waehle(id: string) {
    const neu = new URLSearchParams(suche)
    neu.set('bewerbung', id)
    setSuche(neu, { replace: true })
  }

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
    <div className="space-y-6 [overflow-wrap:anywhere]">
      <div>
        <h1 className="text-2xl font-semibold">Gespräch vorbereiten</h1>
        <p className="mt-2 max-w-prose text-gray-600">
          Plane deine Vorbereitung, übe Antworten und halte fest, was du aus dem Gespräch mitnimmst.
        </p>
      </div>

      {gewaehlt && !auswahl && aktuell && (
        <p role="status" className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">
          Die verlinkte Bewerbung ist nicht verfügbar. Du siehst die erste Bewerbung deiner Liste.
        </p>
      )}

      {!aktuell ? (
        <div className="space-y-3 border-t border-tinte/15 pt-6">
          <h2 className="font-titel text-2xl text-petrol-dunkel">Noch keine Bewerbung</h2>
          <p className="max-w-prose text-gray-600">
            Lege zuerst einen Entwurf an. Schon vor der Einladung kannst du dich auf die Stelle vorbereiten.
          </p>
          <Link to="/neu" className="inline-flex min-h-11 items-center rounded-md bg-petrol px-4 text-sm font-medium text-white hover:bg-petrol-dunkel">
            Bewerbung anlegen
          </Link>
        </div>
      ) : (
        <div className={liste.length > 1 ? 'grid gap-6 lg:grid-cols-[minmax(12rem,24%)_minmax(0,1fr)]' : 'max-w-4xl'}>
          {liste.length > 1 && (
            <div className="min-w-0">
              <label className="block text-sm font-medium lg:hidden">
                Bewerbung auswählen
                <select className={`${feld} mt-1 min-h-11`} value={aktuell.id} onChange={(event) => waehle(event.target.value)}>
                  {liste.map((eintrag) => (
                    <option key={eintrag.id} value={eintrag.id}>
                      {eintrag.firma || 'Ohne Firma'} · {eintrag.stelle || 'Ohne Stelle'}
                      {eintrag.interview_termin && ` · ${formatiereDatumZeit(eintrag.interview_termin)}`}
                    </option>
                  ))}
                </select>
              </label>
              <ul aria-label="Bewerbungen" className="hidden max-h-[60dvh] space-y-1 overflow-y-auto p-1 lg:block">
                {liste.map((eintrag) => (
                  <li key={eintrag.id}>
                    <button
                      type="button"
                      onClick={() => waehle(eintrag.id)}
                      aria-current={eintrag.id === aktuell.id ? 'true' : undefined}
                      className={`w-full rounded-md border px-3 py-2 text-left text-sm ${
                        eintrag.id === aktuell.id ? 'border-petrol bg-petrol/10' : 'border-transparent hover:bg-petrol-hell'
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
            </div>
          )}
          <Vorbereitung
            key={aktuell.id}
            eintrag={aktuell}
            onAnzeigeGespeichert={(text) => anzeigeGespeichert(aktuell.id, text)}
            onAenderung={(aenderung) => aktualisiere(aktuell.id, aenderung)}
            geschichten={geschichten}
            geschichtenFehlen={geschichtenFehlen}
            onGeschichten={setGeschichten}
          />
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
      <details className="border-y border-tinte/15 pb-0 open:pb-4" open={!eintrag.job_text?.trim()}>
        <summary className="cursor-pointer py-3 text-sm font-medium text-petrol">
          Stellenanzeige und Anschreiben
        </summary>
        <Unterlagen eintrag={eintrag} onAnzeigeGespeichert={onAnzeigeGespeichert} />
      </details>

      <Bereichsreiter<Reiter>
        label="Teile der Vorbereitung"
        optionen={REITER}
        aktiv={reiter}
        onWahl={setReiter}
      />

      <div id="bereich-plan" role="tabpanel" aria-labelledby="reiter-plan" tabIndex={0} hidden={reiter !== 'plan'} className="space-y-4">
        {!eintrag.passungsplan && (
          <p className="text-sm text-gray-600">
            Ohne Stellenanalyse enthält der Plan noch keine Vorschläge aus deinem Lebenslauf.
          </p>
        )}
        <Vorbereitungsplan eintrag={eintrag} />
      </div>
      <div id="bereich-ueben" role="tabpanel" aria-labelledby="reiter-ueben" tabIndex={0} hidden={reiter !== 'ueben'}>
        <Probegespraech
          eintrag={eintrag}
          geschichten={geschichten}
          onGespeichert={(uebung) => onAenderung({ uebung })}
          onZuGeschichten={() => {
            setReiter('geschichten')
            document.getElementById('reiter-geschichten')?.focus()
          }}
        />
      </div>
      <div id="bereich-geschichten" role="tabpanel" aria-labelledby="reiter-geschichten" tabIndex={0} hidden={reiter !== 'geschichten'}>
        <Geschichten geschichten={geschichten} tabelleFehlt={geschichtenFehlen} onAenderung={onGeschichten} />
      </div>
      <div id="bereich-danach" role="tabpanel" aria-labelledby="reiter-danach" tabIndex={0} hidden={reiter !== 'danach'}>
        <NachbereitungAbschnitt eintrag={eintrag} onGespeichert={(nachbereitung) => onAenderung({ nachbereitung })} />
      </div>
    </div>
  )
}
