import { useEffect, useState } from 'react'
import { speichereStellenanzeige } from '../lib/supabase'
import type { GespraechKurz } from '../types'
import { holeAnzeigeVomLink } from './aufruf'

/** Bewerbungen, bei denen der Abruf vom Link in dieser Sitzung schon versucht wurde. Ein zweiter Versuch bringt nichts Neues. */
const versucht = new Set<string>()

interface Props {
  eintrag: GespraechKurz
  onAnzeigeGespeichert: (text: string) => void
}

/** Anzeige und Anschreiben sind die Grundlage. Fehlt die Anzeige, kommt sie zuerst. */
export function Unterlagen({ eintrag, onAnzeigeGespeichert }: Props) {
  const anzeige = eintrag.job_text?.trim() ?? ''
  const anschreiben = eintrag.anschreiben?.trim() ?? ''
  /** Bewerbung, deren Anzeige eben automatisch vom Link kam. Dann lohnt ein kurzer Blick auf den Text. */
  const [geholtFuer, setGeholtFuer] = useState<string | null>(null)

  return (
    <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-4 text-sm">
      <h3 className="font-semibold">Deine Grundlage</h3>
      {anzeige ? (
        <details>
          <summary className="cursor-pointer font-medium text-petrol">Gespeicherte Stellenanzeige ansehen</summary>
          {geholtFuer === eintrag.id && (
            <p className="mt-2 text-gray-700">
              Der Text wurde automatisch vom Link geholt und gespeichert. Er kann Menüs und Hinweise der Seite enthalten.
            </p>
          )}
          <p className="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap rounded border border-gray-100 bg-gray-50 p-3">
            {anzeige}
          </p>
        </details>
      ) : (
        <AnzeigeNachtragen
          key={eintrag.id}
          eintrag={eintrag}
          onGespeichert={onAnzeigeGespeichert}
          onGeholt={(text) => {
            setGeholtFuer(eintrag.id)
            onAnzeigeGespeichert(text)
          }}
        />
      )}
      {eintrag.job_url && (
        <p className="text-gray-600">
          Online:{' '}
          <a href={eintrag.job_url} target="_blank" rel="noopener noreferrer" className="break-all text-petrol underline">
            {eintrag.job_url}
          </a>
        </p>
      )}
      {anschreiben ? (
        <details>
          <summary className="cursor-pointer font-medium text-petrol">Dein Anschreiben ansehen</summary>
          <p className="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap rounded border border-gray-100 bg-gray-50 p-3">
            {anschreiben}
          </p>
        </details>
      ) : (
        <p className="text-gray-600">Kein Anschreiben gespeichert. Dann zählt vor allem der Lebenslauf.</p>
      )}
    </section>
  )
}

function AnzeigeNachtragen({
  eintrag,
  onGespeichert,
  onGeholt,
}: {
  eintrag: GespraechKurz
  onGespeichert: (text: string) => void
  onGeholt: (text: string) => void
}) {
  const [text, setText] = useState('')
  const [speichert, setSpeichert] = useState(false)
  const [fehler, setFehler] = useState(false)
  // Gibt es einen Link, wird die Anzeige zuerst von dort geholt. Erst wenn das scheitert, kommt das Feld zum Einfügen.
  const [holt, setHolt] = useState(() => Boolean(eintrag.job_url) && !versucht.has(eintrag.id))
  const [linkGescheitert, setLinkGescheitert] = useState(() => Boolean(eintrag.job_url) && versucht.has(eintrag.id))

  useEffect(() => {
    if (!eintrag.job_url || versucht.has(eintrag.id)) return
    versucht.add(eintrag.id)
    let aktiv = true
    void holeAnzeigeVomLink(eintrag.id).then((ergebnis) => {
      if (!aktiv) return
      if (ergebnis.art === 'ok') onGeholt(ergebnis.daten)
      else {
        setHolt(false)
        setLinkGescheitert(true)
      }
    })
    return () => {
      aktiv = false
    }
    // Läuft einmal je Bewerbung: Die Komponente wird mit key={eintrag.id} neu angelegt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (holt) {
    return (
      <p role="status" className="rounded-md border border-gray-200 bg-gray-50 p-3 text-gray-700">
        Die Stellenanzeige wird vom Link geholt und gespeichert …
      </p>
    )
  }

  async function sichern() {
    const sauber = text.trim()
    if (!sauber) return
    setSpeichert(true)
    setFehler(false)
    const { error } = await speichereStellenanzeige(eintrag.id, sauber)
    setSpeichert(false)
    if (error) setFehler(true)
    else onGespeichert(sauber)
  }

  return (
    <div className="space-y-2 rounded-md border border-orange-300 bg-orange-50 p-3">
      <p className="font-medium">Die Stellenanzeige ist nicht gespeichert.</p>
      <p className="text-gray-700">
        {linkGescheitert && 'Vom Link ließ sie sich nicht automatisch lesen: Die Seite blockiert den Abruf oder die Anzeige ist nicht mehr online. '}
        Sie ist die wichtigste Grundlage fürs Gespräch, und Anzeigen verschwinden oft, sobald die Stelle besetzt ist. Füg
        den Text hier ein.
      </p>
      <label htmlFor="anzeige-nachtragen" className="sr-only">
        Text der Stellenanzeige
      </label>
      <textarea
        id="anzeige-nachtragen"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        className="w-full rounded-md border border-gray-300 bg-white p-2"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={sichern}
          disabled={speichert || !text.trim()}
          className="rounded-md bg-petrol px-3 py-1.5 font-medium text-white disabled:opacity-50"
        >
          {speichert ? 'Wird gespeichert …' : 'Anzeige speichern'}
        </button>
        {fehler && (
          <span role="alert" className="text-red-700">
            Speichern hat nicht geklappt. Bitte noch einmal versuchen.
          </span>
        )}
      </div>
    </div>
  )
}
