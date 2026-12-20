import { useState } from 'react'
import { feld, knopf, knopfLeise } from '../coach/klassen'
import { useKiAuswertung } from '../coach/kiAuswertung'
import { useMaschinenArbeit } from '../maschine/maschine'
import type { FrageArt, Geschichte, GespraechKurz, Uebung, UebungAntwort, UebungRueckmeldung } from '../types'
import { holeFragen, holeRueckmeldung } from './aufruf'
import { alsUebung, gespraechHinweis, speichereUebung } from './daten'

const ART_NAME: Record<FrageArt, string> = {
  einstieg: 'Einstieg',
  motivation: 'Motivation',
  fachlich: 'Fachlich',
  verhalten: 'Verhalten',
  luecke: 'Heikle Stelle',
  rahmen: 'Rahmen',
}

interface Props {
  eintrag: GespraechKurz
  geschichten: Geschichte[]
  onGespeichert: (uebung: Uebung) => void
  /** Wechselt zu den Beispielgeschichten, wenn die Rückmeldung eine empfiehlt. */
  onZuGeschichten: () => void
}

/**
 * Probegespräch: sieben Fragen, die für diese Stelle wahrscheinlich kommen. Zu jeder Antwort gibt es Rückmeldung.
 * Fragen und Antworten liegen an der Bewerbung, damit man später weitermachen kann.
 */
export function Probegespraech({ eintrag, geschichten, onGespeichert, onZuGeschichten }: Props) {
  const werteAus = useKiAuswertung()
  const [uebung, setUebung] = useState<Uebung | null>(() => alsUebung(eintrag.uebung))
  const [nr, setNr] = useState(() => ersteOffene(alsUebung(eintrag.uebung)))
  const [entwurf, setEntwurf] = useState<string | null>(null)
  const [arbeit, setArbeit] = useState<null | 'fragen' | 'rueckmeldung'>(null)
  const [fehler, setFehler] = useState<string | null>(null)

  useMaschinenArbeit(
    'probegespraech',
    arbeit !== null,
    arbeit === 'fragen' ? 'Die Fragen fürs Gespräch werden vorbereitet …' : 'Deine Antwort wird gelesen …',
  )

  async function sichern(neu: Uebung): Promise<boolean> {
    setUebung(neu)
    const { error } = await speichereUebung(eintrag.id, neu)
    if (error) {
      setFehler(gespraechHinweis(error, 'Das Probegespräch konnte nicht gespeichert werden. Es gilt bis zum Neuladen der Seite.'))
      return false
    }
    onGespeichert(neu)
    return true
  }

  async function starten() {
    if (uebung && !window.confirm('Neue Fragen erzeugen? Die bisherigen Fragen und Antworten werden ersetzt.')) return
    setArbeit('fragen')
    setFehler(null)
    const ergebnis = werteAus(await holeFragen(eintrag.id))
    setArbeit(null)
    if (ergebnis.fehler !== null) {
      setFehler(ergebnis.fehler)
      return
    }
    setNr(0)
    setEntwurf(null)
    await sichern({ erstellt_am: new Date().toISOString(), fragen: ergebnis.daten, antworten: [] })
  }

  if (!uebung) {
    return (
      <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-4 text-sm">
        <h3 className="font-semibold">Probegespräch</h3>
        <p className="text-gray-700">
          Sieben Fragen, die für genau diese Stelle wahrscheinlich kommen: aus der Anzeige, der Analyse und deinem
          Lebenslauf. Darunter auch die unangenehme. Du antwortest schriftlich, so wie du es sagen würdest, und bekommst
          zu jeder Antwort eine ehrliche Rückmeldung.
        </p>
        <p className="text-gray-600">Am meisten bringt es, die Antwort erst laut zu sprechen und dann aufzuschreiben.</p>
        {fehler && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-red-900">{fehler}</p>}
        <button type="button" onClick={() => void starten()} disabled={arbeit !== null} className={knopf}>
          {arbeit === 'fragen' ? 'Fragen werden vorbereitet …' : 'Probegespräch starten'}
        </button>
      </section>
    )
  }

  const frage = uebung.fragen[Math.min(nr, uebung.fragen.length - 1)]!
  const gespeichert = uebung.antworten.find((antwort) => antwort.frage_id === frage.id) ?? null
  const text = entwurf ?? gespeichert?.antwort ?? ''
  const beantwortet = uebung.fragen.filter((eintragFrage) =>
    uebung.antworten.some((antwort) => antwort.frage_id === eintragFrage.id && antwort.rueckmeldung),
  ).length
  // Rückmeldung gilt für die gespeicherte Antwort. Sobald der Text abweicht, wird sie ausgeblendet.
  const rueckmeldung = gespeichert && text.trim() === gespeichert.antwort ? gespeichert.rueckmeldung : null

  async function rueckmeldungHolen() {
    if (!uebung) return
    const antwortText = text.trim()
    setArbeit('rueckmeldung')
    setFehler(null)
    const ergebnis = werteAus(
      await holeRueckmeldung({ bewerbung_id: eintrag.id, frage: frage.frage, art: frage.art, worauf: frage.worauf, antwort: antwortText }),
    )
    setArbeit(null)
    if (ergebnis.fehler !== null) {
      setFehler(ergebnis.fehler)
      return
    }
    const neu: UebungAntwort = { frage_id: frage.id, antwort: antwortText, rueckmeldung: ergebnis.daten, am: new Date().toISOString() }
    setEntwurf(null)
    await sichern({ ...uebung, antworten: [...uebung.antworten.filter((antwort) => antwort.frage_id !== frage.id), neu] })
  }

  function gehe(zu: number) {
    setNr(Math.max(0, Math.min(uebung!.fragen.length - 1, zu)))
    setEntwurf(null)
    setFehler(null)
  }

  return (
    <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">Probegespräch</h3>
        <p className="text-gray-600" aria-live="polite">
          {beantwortet} von {uebung.fragen.length} Fragen geübt
        </p>
      </div>

      <ol className="flex flex-wrap gap-1" aria-label="Fragen">
        {uebung.fragen.map((eintragFrage, index) => {
          const fertig = uebung.antworten.some((antwort) => antwort.frage_id === eintragFrage.id && antwort.rueckmeldung)
          return (
            <li key={eintragFrage.id}>
              <button
                type="button"
                onClick={() => gehe(index)}
                aria-current={index === nr ? 'step' : undefined}
                aria-label={`Frage ${index + 1}${fertig ? ', geübt' : ''}`}
                disabled={arbeit !== null}
                className={`size-8 rounded-full border text-sm font-medium disabled:opacity-50 ${
                  index === nr
                    ? 'border-petrol bg-petrol text-white'
                    : fertig
                      ? 'border-petrol-rand bg-petrol-hell text-petrol-dunkel'
                      : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                {index + 1}
              </button>
            </li>
          )
        })}
      </ol>

      <div className="space-y-2">
        <p className="text-xs font-medium text-petrol">
          Frage {nr + 1} · {ART_NAME[frage.art]}
        </p>
        <p className="font-titel text-lg text-petrol-dunkel">„{frage.frage}“</p>
      </div>

      <label className="block">
        <span className="mb-1 block font-medium">Deine Antwort, so wie du sie sagen würdest</span>
        <textarea
          value={text}
          onChange={(event) => setEntwurf(event.target.value)}
          rows={6}
          className={feld}
          disabled={arbeit !== null}
          placeholder="Ein bis zwei Minuten Redezeit sind etwa 120 bis 250 Wörter."
        />
      </label>

      {fehler && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-red-900">{fehler}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void rueckmeldungHolen()}
          disabled={arbeit !== null || text.trim().length < 20 || Boolean(rueckmeldung)}
          className={knopf}
        >
          {arbeit === 'rueckmeldung' ? 'Wird gelesen …' : gespeichert?.rueckmeldung && !rueckmeldung ? 'Neue Fassung prüfen lassen' : 'Rückmeldung holen'}
        </button>
        {nr > 0 && (
          <button type="button" onClick={() => gehe(nr - 1)} disabled={arbeit !== null} className={knopfLeise}>
            Zurück
          </button>
        )}
        {nr < uebung.fragen.length - 1 && (
          <button type="button" onClick={() => gehe(nr + 1)} disabled={arbeit !== null} className={knopfLeise}>
            {rueckmeldung ? 'Nächste Frage' : 'Überspringen'}
          </button>
        )}
      </div>

      {rueckmeldung && (
        <RueckmeldungAnzeige
          rueckmeldung={rueckmeldung}
          worauf={frage.worauf}
          hatGeschichte={geschichten.some((geschichte) => geschichte.titel === rueckmeldung.geschichte)}
          onZuGeschichten={onZuGeschichten}
        />
      )}

      <p className="border-t border-gray-100 pt-3 text-xs text-gray-500">
        Die Fragen sind eine Einschätzung der KI aus Anzeige und Lebenslauf, keine Vorhersage. Die bessere Fassung nutzt
        nur, was du gesagt hast oder was in deinen Unterlagen steht. Stellen in eckigen Klammern musst du selbst füllen.{' '}
        <button type="button" onClick={() => void starten()} disabled={arbeit !== null} className="text-petrol underline disabled:opacity-50">
          Neue Fragen erzeugen
        </button>
      </p>
    </section>
  )
}

function ersteOffene(uebung: Uebung | null): number {
  if (!uebung) return 0
  const index = uebung.fragen.findIndex(
    (frage) => !uebung.antworten.some((antwort) => antwort.frage_id === frage.id && antwort.rueckmeldung),
  )
  return index === -1 ? 0 : index
}

function RueckmeldungAnzeige({
  rueckmeldung,
  worauf,
  hatGeschichte,
  onZuGeschichten,
}: {
  rueckmeldung: UebungRueckmeldung
  worauf: string
  hatGeschichte: boolean
  onZuGeschichten: () => void
}) {
  return (
    <div className="space-y-3 rounded-md border border-gray-200 bg-papier/40 p-3">
      {worauf && (
        <p>
          <span className="font-medium">Worauf es ankommt. </span>
          {worauf}
        </p>
      )}
      {rueckmeldung.gut.length > 0 && (
        <div>
          <p className="font-medium text-green-900">Das trägt</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {rueckmeldung.gut.map((punkt, index) => (
              <li key={index}>{punkt}</li>
            ))}
          </ul>
        </div>
      )}
      {rueckmeldung.fehlt.length > 0 && (
        <div>
          <p className="font-medium text-orange-800">Das fehlt oder schadet</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {rueckmeldung.fehlt.map((punkt, index) => (
              <li key={index}>{punkt}</li>
            ))}
          </ul>
        </div>
      )}
      {rueckmeldung.besser && (
        <div>
          <p className="font-medium">So könnte es klingen</p>
          <p className="mt-1 whitespace-pre-wrap rounded bg-white p-3">{rueckmeldung.besser}</p>
        </div>
      )}
      {rueckmeldung.geschichte && hatGeschichte && (
        <p>
          Deine Geschichte „{rueckmeldung.geschichte}“ würde hier passen.{' '}
          <button type="button" onClick={onZuGeschichten} className="text-petrol underline">
            Ansehen
          </button>
        </p>
      )}
      <p className="text-gray-600">Änder deine Antwort oben und lass sie noch einmal prüfen. Erst die zweite Fassung sitzt.</p>
    </div>
  )
}
