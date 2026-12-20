import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { feld, knopf, knopfLeise } from '../coach/klassen'
import { useKiAuswertung } from '../coach/kiAuswertung'
import { PFADE_HINWEIS } from '../lib/supabase'
import { useMaschinenArbeit } from '../maschine/maschine'
import type { Geschichte, GeschichteEingabe } from '../types'
import { ordneGeschichte } from './aufruf'
import { gespraechHinweis, leereGeschichte, loescheGeschichte, speichereGeschichte } from './daten'

interface Props {
  geschichten: Geschichte[]
  /** Die Tabelle fehlt noch (Migration 20261218). */
  tabelleFehlt: boolean
  onAenderung: (geschichten: Geschichte[]) => void
}

/** Was gerade bearbeitet wird: eine bestehende Geschichte (id) oder eine neue (null). */
interface Bearbeitung {
  id: string | null
  werte: GeschichteEingabe
  themenText: string
  /** Rückfrage der KI zu dem, was in der Erzählung fehlt. */
  fehlt: string
}

const FELDER: { schluessel: 'situation' | 'aufgabe' | 'handlung' | 'ergebnis'; name: string; hilfe: string }[] = [
  { schluessel: 'situation', name: 'Lage', hilfe: 'Wo und wann war das, was war los?' },
  { schluessel: 'aufgabe', name: 'Deine Aufgabe', hilfe: 'Was solltest du erreichen oder lösen?' },
  { schluessel: 'handlung', name: 'Was du getan hast', hilfe: '„Ich“, nicht „wir“. Schritt für Schritt.' },
  { schluessel: 'ergebnis', name: 'Was dabei herauskam', hilfe: 'Zahl, Rückmeldung oder was sich danach geändert hat.' },
]

/**
 * Beispielgeschichten: eine Handvoll Erlebnisse, die sich in fast jedem Gespräch erzählen lassen.
 * Sie gehören der Person, nicht einer Bewerbung, und werden über Bewerbungen hinweg wiederverwendet.
 */
export function Geschichten({ geschichten, tabelleFehlt, onAenderung }: Props) {
  const { session } = useAuth()
  const userId = session?.user.id
  const werteAus = useKiAuswertung()
  const [bearbeitung, setBearbeitung] = useState<Bearbeitung | null>(null)
  const [notiz, setNotiz] = useState('')
  const [ordnet, setOrdnet] = useState(false)
  const [speichert, setSpeichert] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)

  useMaschinenArbeit('geschichte', ordnet, 'Deine Erzählung wird geordnet …')

  if (tabelleFehlt) {
    return <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">{PFADE_HINWEIS}</p>
  }

  async function ordnen() {
    setOrdnet(true)
    setFehler(null)
    const ergebnis = werteAus(await ordneGeschichte(notiz.trim()))
    setOrdnet(false)
    if (ergebnis.fehler !== null) {
      setFehler(ergebnis.fehler)
      return
    }
    const { fehlt, ...werte } = ergebnis.daten
    setBearbeitung({ id: null, werte, themenText: werte.themen.join(', '), fehlt })
  }

  async function speichern() {
    if (!bearbeitung || !userId) return
    const eingabe: GeschichteEingabe = {
      titel: bearbeitung.werte.titel.trim(),
      situation: bearbeitung.werte.situation.trim(),
      aufgabe: bearbeitung.werte.aufgabe.trim(),
      handlung: bearbeitung.werte.handlung.trim(),
      ergebnis: bearbeitung.werte.ergebnis.trim(),
      themen: bearbeitung.themenText
        .split(',')
        .map((thema) => thema.trim())
        .filter(Boolean)
        .slice(0, 6),
    }
    setSpeichert(true)
    setFehler(null)
    const { geschichte, error } = await speichereGeschichte(userId, bearbeitung.id, eingabe)
    setSpeichert(false)
    if (error || !geschichte) {
      setFehler(gespraechHinweis(error, 'Die Geschichte konnte nicht gespeichert werden. Bitte noch einmal versuchen.'))
      return
    }
    onAenderung([geschichte, ...geschichten.filter((alt) => alt.id !== geschichte.id)])
    setBearbeitung(null)
    setNotiz('')
  }

  async function loeschen(geschichte: Geschichte) {
    if (!window.confirm(`Die Geschichte „${geschichte.titel}“ wirklich löschen?`)) return
    setFehler(null)
    const { error } = await loescheGeschichte(geschichte.id)
    if (error) {
      setFehler('Löschen hat nicht geklappt. Bitte noch einmal versuchen.')
      return
    }
    onAenderung(geschichten.filter((alt) => alt.id !== geschichte.id))
  }

  function setzeFeld(schluessel: keyof GeschichteEingabe, wert: string) {
    setBearbeitung((alt) => (alt ? { ...alt, werte: { ...alt.werte, [schluessel]: wert } } : alt))
  }

  return (
    <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-4 text-sm">
      <div>
        <h3 className="font-semibold">Deine Beispielgeschichten</h3>
        <p className="mt-1 text-gray-700">
          Fünf bis sieben Erlebnisse reichen für fast jedes Gespräch: einmal etwas gelöst, einmal einen Fehler gemacht
          und daraus gelernt, einmal mit jemand Schwierigem klargekommen, einmal unter Druck geliefert. Sie müssen nicht
          aus einem Bürojob kommen. Ausbildung, Nebenjob, Verein oder Familie zählen genauso.
        </p>
      </div>

      {fehler && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-red-900">{fehler}</p>}

      {bearbeitung ? (
        <div className="space-y-3 rounded-md border border-petrol-rand bg-petrol-hell/40 p-3">
          {bearbeitung.fehlt && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-950">
              <span className="font-medium">Das fehlt noch: </span>
              {bearbeitung.fehlt}
            </p>
          )}
          <label className="block">
            <span className="mb-1 block font-medium">Titel</span>
            <input value={bearbeitung.werte.titel} onChange={(event) => setzeFeld('titel', event.target.value)} className={feld} />
          </label>
          {FELDER.map(({ schluessel, name, hilfe }) => (
            <label key={schluessel} className="block">
              <span className="mb-1 block font-medium">{name}</span>
              <textarea
                value={bearbeitung.werte[schluessel]}
                onChange={(event) => setzeFeld(schluessel, event.target.value)}
                rows={schluessel === 'handlung' ? 4 : 2}
                className={feld}
                placeholder={hilfe}
              />
            </label>
          ))}
          <label className="block">
            <span className="mb-1 block font-medium">Wofür ist das ein Beleg?</span>
            <input
              value={bearbeitung.themenText}
              onChange={(event) => setBearbeitung({ ...bearbeitung, themenText: event.target.value })}
              className={feld}
              placeholder="z. B. Zuverlässigkeit, Umgang mit Kunden, Konflikt"
            />
            <span className="mt-1 block text-xs text-gray-500">Stichworte, mit Komma getrennt.</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void speichern()} disabled={speichert || !bearbeitung.werte.titel.trim()} className={knopf}>
              {speichert ? 'Wird gespeichert …' : 'Geschichte speichern'}
            </button>
            <button type="button" onClick={() => setBearbeitung(null)} disabled={speichert} className={knopfLeise}>
              Abbrechen
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2 rounded-md border border-dashed border-gray-300 p-3">
          <label className="block">
            <span className="mb-1 block font-medium">Neue Geschichte: Erzähl einfach drauflos</span>
            <textarea
              value={notiz}
              onChange={(event) => setNotiz(event.target.value)}
              rows={4}
              className={feld}
              disabled={ordnet}
              placeholder="Stichworte reichen. Was war los, was hast du gemacht, wie ging es aus?"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void ordnen()} disabled={ordnet || notiz.trim().length < 40} className={knopf}>
              {ordnet ? 'Wird geordnet …' : 'Von der KI ordnen lassen'}
            </button>
            <button
              type="button"
              onClick={() => setBearbeitung({ id: null, werte: leereGeschichte(), themenText: '', fehlt: '' })}
              disabled={ordnet}
              className={knopfLeise}
            >
              Selbst eintragen
            </button>
          </div>
          <p className="text-xs text-gray-500">Die KI sortiert nur, was du erzählst. Sie erfindet nichts dazu und fragt nach, was fehlt.</p>
        </div>
      )}

      {geschichten.length === 0 ? (
        <p className="text-gray-600">Noch keine Geschichte. Fang mit der an, die du am liebsten erzählst.</p>
      ) : (
        <ul className="space-y-3">
          {geschichten.map((geschichte) => (
            <li key={geschichte.id} className="rounded-md border border-gray-200 p-3">
              <details>
                <summary className="cursor-pointer font-medium">
                  {geschichte.titel}
                  {geschichte.themen.length > 0 && <span className="ml-2 font-normal text-gray-500">{geschichte.themen.join(' · ')}</span>}
                </summary>
                <dl className="mt-2 space-y-2">
                  {FELDER.map(({ schluessel, name }) =>
                    geschichte[schluessel] ? (
                      <div key={schluessel}>
                        <dt className="text-xs font-medium text-gray-500">{name}</dt>
                        <dd className="whitespace-pre-wrap">{geschichte[schluessel]}</dd>
                      </div>
                    ) : null,
                  )}
                </dl>
                <div className="mt-3 flex gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setBearbeitung({
                        id: geschichte.id,
                        werte: {
                          titel: geschichte.titel,
                          situation: geschichte.situation,
                          aufgabe: geschichte.aufgabe,
                          handlung: geschichte.handlung,
                          ergebnis: geschichte.ergebnis,
                          themen: geschichte.themen,
                        },
                        themenText: geschichte.themen.join(', '),
                        fehlt: '',
                      })
                    }
                    className="text-petrol underline"
                  >
                    Bearbeiten
                  </button>
                  <button type="button" onClick={() => void loeschen(geschichte)} className="text-red-700 underline">
                    Löschen
                  </button>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
