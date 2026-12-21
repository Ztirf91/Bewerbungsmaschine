import { useState } from 'react'
import { feld, knopf, knopfLeise } from '../coach/klassen'
import { useKiAuswertung } from '../coach/kiAuswertung'
import { useMaschinenArbeit } from '../maschine/maschine'
import type { FrageArt, Geschichte, GespraechKurz, Uebung, UebungAntwort, UebungRueckmeldung } from '../types'
import { holeAbschrift, holeFragen, holeRueckmeldung } from './aufruf'
import { alsUebung, gespraechHinweis, speichereUebung } from './daten'
import {
  alsBase64,
  AUFNAHME_MAX_SEKUNDEN,
  kannAufnehmen,
  kannVorlesen,
  leseVor,
  minuten,
  stoppeVorlesen,
  useAufnahme,
  type Aufnahme,
} from './sprache'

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
  const [entwuerfe, setEntwuerfe] = useState<Record<string, string>>({})
  const [arbeit, setArbeit] = useState<null | 'fragen' | 'rueckmeldung' | 'abschrift'>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  /** Je Frage: wie lange zuletzt gesprochen wurde und wie viele Wörter dabei herauskamen. Gilt bis zum Neuladen. */
  const [gesprochen, setGesprochen] = useState<Record<string, { sekunden: number; woerter: number }>>({})
  const [liestVor, setLiestVor] = useState(false)
  const aufnahme = useAufnahme(setFehler)

  useMaschinenArbeit(
    'probegespraech',
    arbeit !== null,
    arbeit === 'fragen'
      ? 'Die Fragen fürs Gespräch werden vorbereitet …'
      : arbeit === 'abschrift'
        ? 'Deine Aufnahme wird in Text umgewandelt …'
        : 'Deine Antwort wird gelesen …',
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
    setEntwuerfe({})
    await sichern({ erstellt_am: new Date().toISOString(), fragen: ergebnis.daten, antworten: [] })
  }

  if (!uebung) {
    return (
      <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-4 text-sm">
        <h3 className="font-semibold">Probegespräch</h3>
        <p className="text-gray-700">
          Übe sieben mögliche Fragen zu dieser Stelle. Sprich deine Antwort ein oder schreib auf, was du im Gespräch
          sagen würdest. Zu jeder Antwort bekommst du Hinweise und einen Formulierungsvorschlag.
        </p>
        <p className="text-gray-600">Du kannst dir jede Frage vorlesen lassen und wie im Gespräch laut antworten.</p>
        {fehler && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-red-900">{fehler}</p>}
        <button type="button" onClick={() => void starten()} disabled={arbeit !== null} className={knopf}>
          {arbeit === 'fragen' ? 'Fragen werden vorbereitet …' : 'Probegespräch starten'}
        </button>
      </section>
    )
  }

  const frage = uebung.fragen[Math.min(nr, uebung.fragen.length - 1)]!
  const gespeichert = uebung.antworten.find((antwort) => antwort.frage_id === frage.id) ?? null
  const text = entwuerfe[frage.id] ?? gespeichert?.antwort ?? ''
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
    await sichern({ ...uebung, antworten: [...uebung.antworten.filter((antwort) => antwort.frage_id !== frage.id), neu] })
  }

  /** Die fertige Aufnahme wird zu Text und hinten an den Entwurf der Frage gehängt. */
  async function schreibeAb(fertig: Aufnahme) {
    setArbeit('abschrift')
    setFehler(null)
    let audio: string
    try {
      audio = await alsBase64(fertig.blob)
    } catch {
      setArbeit(null)
      setFehler('Die Aufnahme konnte nicht gelesen werden. Bitte noch einmal sprechen.')
      return
    }
    const ergebnis = werteAus(await holeAbschrift({ audio, typ: fertig.blob.type, sekunden: fertig.sekunden }))
    setArbeit(null)
    if (ergebnis.fehler !== null) {
      setFehler(ergebnis.fehler)
      return
    }
    const neuerText = ergebnis.daten.text
    setEntwuerfe((alt) => {
      const bisher = (alt[frage.id] ?? gespeichert?.antwort ?? '').trim()
      return { ...alt, [frage.id]: (bisher ? `${bisher} ${neuerText}` : neuerText).slice(0, 4000) }
    })
    setGesprochen((alt) => ({
      ...alt,
      [frage.id]: { sekunden: fertig.sekunden, woerter: neuerText.split(/\s+/).filter(Boolean).length },
    }))
  }

  function vorlesen() {
    if (liestVor) {
      stoppeVorlesen()
      setLiestVor(false)
      return
    }
    setLiestVor(true)
    leseVor(frage.frage, () => setLiestVor(false))
  }

  function gehe(zu: number) {
    stoppeVorlesen()
    setLiestVor(false)
    setNr(Math.max(0, Math.min(uebung!.fragen.length - 1, zu)))
    setFehler(null)
  }

  const gesperrt = arbeit !== null || aufnahme.laeuft
  const sprechzeit = gesprochen[frage.id]
  const tempo = sprechzeit && sprechzeit.sekunden >= 10 ? Math.round((sprechzeit.woerter * 60) / sprechzeit.sekunden) : null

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
                disabled={gesperrt}
                className={`size-11 rounded-md border text-sm font-medium disabled:opacity-50 ${
                  index === nr
                    ? 'border-petrol bg-petrol text-white'
                    : fertig
                      ? 'border-petrol-rand bg-petrol-hell text-petrol-dunkel'
                      : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                {index + 1}{fertig && <span aria-hidden="true"> ✓</span>}
              </button>
            </li>
          )
        })}
      </ol>

      <div className="space-y-2">
        <p className="text-xs font-medium text-petrol">
          Frage {nr + 1} · {ART_NAME[frage.art]}
        </p>
        <p className="font-titel text-2xl leading-snug text-petrol-dunkel">„{frage.frage}“</p>
        {kannVorlesen() && (
          <button type="button" onClick={vorlesen} disabled={aufnahme.laeuft} className="text-petrol underline disabled:opacity-50">
            {liestVor ? 'Vorlesen beenden' : 'Frage vorlesen'}
          </button>
        )}
      </div>

      <label className="block">
        <span className="mb-1 block font-medium">Deine Antwort, so wie du sie sagen würdest</span>
        <textarea
          value={text}
          onChange={(event) => setEntwuerfe({ ...entwuerfe, [frage.id]: event.target.value })}
          rows={6}
          aria-describedby="uebung-hilfe"
          className={feld}
          disabled={gesperrt}
          placeholder="Ein bis zwei Minuten Redezeit sind etwa 120 bis 250 Wörter."
        />
        <span id="uebung-hilfe" className="mt-1 block text-sm text-gray-600">
          {text.trim().length < 20 ? 'Für eine Rückmeldung brauchst du mindestens 20 Zeichen.' :
            text.trim().length > 4000 ? 'Bitte kürze deine Antwort auf höchstens 4.000 Zeichen.' :
              !rueckmeldung && 'Dein Entwurf bleibt beim Fragenwechsel erhalten. Mit der Rückmeldung wird er gespeichert.'}
        </span>
      </label>

      {kannAufnehmen() && (
        <div className="space-y-2 rounded-md border border-gray-200 bg-papier/40 p-3">
          <div className="flex flex-wrap items-center gap-3">
            {aufnahme.laeuft ? (
              <button type="button" onClick={aufnahme.beenden} className={knopf}>
                Aufnahme beenden
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  stoppeVorlesen()
                  setLiestVor(false)
                  setFehler(null)
                  void aufnahme.starten((fertig) => void schreibeAb(fertig))
                }}
                disabled={arbeit !== null || text.trim().length >= 4000}
                className={knopfLeise}
              >
                {arbeit === 'abschrift' ? 'Wird in Text umgewandelt …' : text.trim() ? 'Weiter einsprechen' : 'Antwort einsprechen'}
              </button>
            )}
            <p aria-live="polite" className="text-gray-700">
              {aufnahme.laeuft
                ? `Aufnahme läuft: ${minuten(aufnahme.sekunden)} von höchstens ${minuten(AUFNAHME_MAX_SEKUNDEN)}`
                : sprechzeit &&
                  `Zuletzt gesprochen: ${minuten(sprechzeit.sekunden)} Minuten${
                    tempo ? `, etwa ${tempo} Wörter pro Minute. Gut verständlich sind rund 120 bis 150.` : '.'
                  }`}
            </p>
          </div>
          <p className="text-xs text-gray-600">
            Deine Aufnahme wird zur Umwandlung in Text an OpenAI geschickt und danach nicht gespeichert. In der App
            bleibt nur der Text. Du kannst ihn vor der Rückmeldung korrigieren.
          </p>
        </div>
      )}

      {fehler && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-red-900">{fehler}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void rueckmeldungHolen()}
          disabled={gesperrt || text.trim().length < 20 || text.trim().length > 4000 || Boolean(rueckmeldung)}
          className={knopf}
        >
          {arbeit === 'rueckmeldung' ? 'Wird gelesen …' : gespeichert?.rueckmeldung && !rueckmeldung ? 'Neue Fassung prüfen lassen' : 'Rückmeldung holen'}
        </button>
        {nr > 0 && (
          <button type="button" onClick={() => gehe(nr - 1)} disabled={gesperrt} className={knopfLeise}>
            Zurück
          </button>
        )}
        {nr < uebung.fragen.length - 1 && (
          <button type="button" onClick={() => gehe(nr + 1)} disabled={gesperrt} className={knopfLeise}>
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
        <button type="button" onClick={() => void starten()} disabled={gesperrt} className="text-petrol underline disabled:opacity-50">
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
      <p className="text-gray-600">Du kannst deine Antwort oben überarbeiten und erneut prüfen lassen.</p>
    </div>
  )
}
