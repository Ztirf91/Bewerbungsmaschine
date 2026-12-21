import { useState } from 'react'
import { Link } from 'react-router'
import { feld, knopf } from '../coach/klassen'
import { formatiereDatum } from '../lib/datum'
import type { Eindruck, GespraechKurz, Nachbereitung } from '../types'
import { EINDRUCK_WERTE } from '../types'
import { alsNachbereitung, gespraechHinweis, speichereNachbereitung } from './daten'

const EINDRUCK_NAME: Record<Eindruck, string> = {
  gut: 'Lief gut',
  gemischt: 'Gemischt',
  schlecht: 'Lief schlecht',
}

interface Props {
  eintrag: GespraechKurz
  onGespeichert: (nachbereitung: Nachbereitung) => void
}

/**
 * Nach dem echten Gespräch: Was wurde gefragt, was war schwierig, was nimmst du mit.
 * Am selben Tag aufschreiben, danach ist die Hälfte weg. Die Notizen fließen in die Pfad-Prüfung im Karrierecoach.
 */
export function NachbereitungAbschnitt({ eintrag, onGespeichert }: Props) {
  const [gespeichert, setGespeichert] = useState<Nachbereitung>(() => alsNachbereitung(eintrag.nachbereitung))
  const [werte, setWerte] = useState<Nachbereitung>(gespeichert)
  const [speichert, setSpeichert] = useState(false)
  const [meldung, setMeldung] = useState<{ art: 'erfolg' | 'fehler'; text: string } | null>(null)

  const geaendert = (['eindruck', 'fragen', 'schwierig', 'gelernt'] as const).some((schluessel) => werte[schluessel] !== gespeichert[schluessel])

  async function speichern() {
    const neu: Nachbereitung = {
      am: new Date().toISOString(),
      eindruck: werte.eindruck,
      fragen: werte.fragen.trim(),
      schwierig: werte.schwierig.trim(),
      gelernt: werte.gelernt.trim(),
    }
    setSpeichert(true)
    setMeldung(null)
    const { error } = await speichereNachbereitung(eintrag.id, neu)
    setSpeichert(false)
    if (error) {
      setMeldung({ art: 'fehler', text: gespraechHinweis(error, 'Speichern hat nicht geklappt. Bitte noch einmal versuchen.') })
      return
    }
    setGespeichert(neu)
    setWerte(neu)
    onGespeichert(neu)
    setMeldung({ art: 'erfolg', text: 'Festgehalten. Im Karrierecoach zählt das bei der nächsten Pfad-Prüfung mit.' })
  }

  return (
    <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-4 text-sm">
      <div>
        <h3 className="font-semibold">Nach dem Gespräch</h3>
        <p className="mt-1 text-gray-700">
          Welche Antworten sind dir leichtgefallen? Notiere, was du beim nächsten Mal anders machen möchtest.
          {gespeichert.am && ` Zuletzt festgehalten am ${formatiereDatum(gespeichert.am)}.`}
        </p>
      </div>

      <fieldset>
        <legend className="mb-1 font-medium">Wie lief es?</legend>
        <div className="flex flex-wrap gap-2">
          {EINDRUCK_WERTE.map((wert) => (
            <label
              key={wert}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-petrol ${
                werte.eindruck === wert ? 'border-petrol bg-petrol/10' : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <input
                type="radio"
                name={`eindruck-${eintrag.id}`}
                value={wert}
                checked={werte.eindruck === wert}
                onChange={() => setWerte({ ...werte, eindruck: wert })}
                className="size-4 accent-petrol"
              />
              {EINDRUCK_NAME[wert]}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-1 block font-medium">Welche Fragen kamen?</span>
        <textarea
          value={werte.fragen}
          onChange={(event) => setWerte({ ...werte, fragen: event.target.value })}
          rows={3}
          className={feld}
          placeholder="Auch die, mit denen du nicht gerechnet hast."
        />
      </label>
      <label className="block">
        <span className="mb-1 block font-medium">Wo hat es gehakt?</span>
        <textarea
          value={werte.schwierig}
          onChange={(event) => setWerte({ ...werte, schwierig: event.target.value })}
          rows={3}
          className={feld}
          placeholder="Eine Frage ohne gute Antwort, ein Thema, bei dem das Gegenüber skeptisch wurde."
        />
      </label>
      <label className="block">
        <span className="mb-1 block font-medium">Was hast du über die Stelle und den Pfad gelernt?</span>
        <textarea
          value={werte.gelernt}
          onChange={(event) => setWerte({ ...werte, gelernt: event.target.value })}
          rows={3}
          className={feld}
          placeholder="Wie sieht der Alltag wirklich aus? Willst du das noch?"
        />
      </label>

      {meldung && (meldung.art === 'fehler' || !geaendert) && (
        <p
          role={meldung.art === 'fehler' ? 'alert' : 'status'}
          className={`rounded-md px-3 py-2 ${meldung.art === 'fehler' ? 'bg-red-50 text-red-900' : 'bg-green-50 text-green-900'}`}
        >
          {meldung.text}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void speichern()} disabled={!geaendert || speichert} className={knopf}>
          {speichert ? 'Wird gespeichert …' : 'Rückblick speichern'}
        </button>
        <span className="text-gray-600">
          Status, nächsten Schritt und Dank-Mail trägst du an der{' '}
          <Link to={`/bewerbung/${eintrag.id}`} className="text-petrol underline">
            Bewerbung
          </Link>{' '}
          ein.
        </span>
      </div>
    </section>
  )
}
