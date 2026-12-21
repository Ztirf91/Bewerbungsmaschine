import { useState } from 'react'
import { findeFloskeln, zaehleWoerter } from '../../lib/anschreiben'
import type { AbsatzAuftrag, AnschreibenTeile, Kreativitaet } from '../../types'
import { Eingabefeld, eingabeKlassen } from '../Eingabefeld'
import { useMaschinenArbeit } from '../../maschine/maschine'
import { starteMaschinenTon, stoppeMaschinenTon } from '../../maschine/maschinenTon'
import { AbsatzBlock } from './AbsatzBlock'
import { NeuSchreibenKasten } from './NeuSchreibenKasten'

interface Props {
  /** Der gespeicherte Stand. Kommt eine neue Fassung von außen, baut die Seite den Editor per `key` neu auf. */
  gespeichert: AnschreibenTeile
  onSpeichern: (teile: AnschreibenTeile) => Promise<boolean>
  /** Schickt markierte Absätze an die KI. Gibt die neuen Texte zurück oder null bei Fehler (Meldung zeigt die Seite). */
  onAbsaetzeUmschreiben: (auftraege: AbsatzAuftrag[], aktuell: string) => Promise<{ nr: number; text: string; leitsatz?: string }[] | null>
  startKreativitaet: Kreativitaet
  neuSchreibtGerade: boolean
  onNeuSchreiben: (kreativitaet: Kreativitaet, wuensche: string) => void
  onVorherigeWiederherstellen?: () => void
}

/** Im Editor ist der Haupttext eine Liste von Absätzen – so lässt sich jeder einzeln bearbeiten und markieren. */
interface Entwurf {
  betreff: string
  anrede: string
  absaetze: string[]
  /** Leitsatz je Absatz – leer, wenn unbekannt */
  leitsaetze: string[]
  schlusssatz: string
  grussformel: string
  absender_name: string
}

function zuEntwurf(t: AnschreibenTeile): Entwurf {
  const absaetze = t.haupttext.split(/\n\s*\n/).map((a) => a.trim()).filter(Boolean)
  const liste = absaetze.length ? absaetze : ['']
  // Leitsätze nur übernehmen, wenn ihre Zahl zu den Absätzen passt – sonst würden sie falsch zugeordnet.
  const passend = t.leitsaetze && t.leitsaetze.length === liste.length ? t.leitsaetze : liste.map(() => '')
  return { ...t, absaetze: liste, leitsaetze: passend }
}

function zuTeilen(e: Entwurf): AnschreibenTeile {
  const { absaetze, leitsaetze, ...rest } = e
  const behalten = absaetze.map((a, i) => ({ text: a.trim(), leitsatz: leitsaetze[i] ?? '' })).filter((x) => x.text)
  const teile: AnschreibenTeile = { ...rest, haupttext: behalten.map((x) => x.text).join('\n\n') }
  if (behalten.some((x) => x.leitsatz)) teile.leitsaetze = behalten.map((x) => x.leitsatz)
  return teile
}

/** Vergleicht zwei Fassungen inhaltlich (Leitsätze sind eine Liste, daher per JSON). */
function gleich(a: AnschreibenTeile, b: AnschreibenTeile) {
  return JSON.stringify({ ...a, leitsaetze: a.leitsaetze ?? [] }) === JSON.stringify({ ...b, leitsaetze: b.leitsaetze ?? [] })
}

/** Ganzes Anschreiben mit nummerierten Absätzen – damit die KI weiß, wo die markierten Absätze stehen. */
function mitNummern(e: Entwurf): string {
  return [e.anrede, ...e.absaetze.map((a, i) => `[${i + 1}] ${a}`), e.schlusssatz].join('\n\n')
}

export function AnschreibenEditor(props: Props) {
  const { gespeichert, onSpeichern, onAbsaetzeUmschreiben, startKreativitaet, neuSchreibtGerade, onNeuSchreiben, onVorherigeWiederherstellen } = props

  const [entwurf, setEntwurf] = useState<Entwurf>(() => zuEntwurf(gespeichert))
  const [speichert, setSpeichert] = useState(false)
  /** Markierte Absätze (Index → Wunsch) */
  const [markiert, setMarkiert] = useState<Record<number, string>>({})
  const [kiArbeitet, setKiArbeitet] = useState(false)
  /** Text vor der KI-Überarbeitung je Absatz – für „Rückgängig“ */
  const [vorher, setVorher] = useState<Record<number, string>>({})
  const [vorherLeit, setVorherLeit] = useState<Record<number, string>>({})

  const teile = zuTeilen(entwurf)
  // Vergleich mit dem gespeicherten Stand in derselben Form (Absätze bereinigt), sonst gälte er sofort als „geändert“.
  const basis = zuTeilen(zuEntwurf(gespeichert))
  const geaendert = !gleich(teile, basis)
  const floskeln = findeFloskeln(teile)
  const woerter = zaehleWoerter(teile.haupttext)
  const anzahlMarkiert = Object.keys(markiert).length
  const gesperrt = neuSchreibtGerade || kiArbeitet

  // Während markierte Absätze überarbeitet werden, läuft die Maschine.
  useMaschinenArbeit('absaetze', kiArbeitet, 'Markierte Absätze werden überarbeitet …')

  function feld(name: Exclude<keyof Entwurf, 'absaetze' | 'leitsaetze'>, wert: string) {
    setEntwurf((alt) => ({ ...alt, [name]: wert }))
  }

  function absatzText(index: number, text: string) {
    setEntwurf((alt) => ({ ...alt, absaetze: alt.absaetze.map((a, i) => (i === index ? text : a)) }))
  }

  function markieren(index: number, an: boolean) {
    setMarkiert((alt) => {
      const neu = { ...alt }
      if (an) neu[index] = neu[index] ?? ''
      else delete neu[index]
      return neu
    })
  }

  async function markierteUmschreiben() {
    const auftraege: AbsatzAuftrag[] = Object.entries(markiert).map(([index, wunsch]) => ({
      nr: Number(index) + 1,
      text: entwurf.absaetze[Number(index)],
      wunsch: wunsch.trim(),
    }))
    setKiArbeitet(true)
    const ergebnis = await onAbsaetzeUmschreiben(auftraege, mitNummern(entwurf))
    setKiArbeitet(false)
    if (!ergebnis) return

    const sicherung: Record<number, string> = { ...vorher }
    const sicherungLeit: Record<number, string> = { ...vorherLeit }
    const neueAbsaetze = [...entwurf.absaetze]
    const neueLeitsaetze = [...entwurf.leitsaetze]
    for (const { nr, text, leitsatz } of ergebnis) {
      const index = nr - 1
      if (index < 0 || index >= neueAbsaetze.length || !text?.trim()) continue
      if (sicherung[index] === undefined) {
        sicherung[index] = neueAbsaetze[index]
        sicherungLeit[index] = neueLeitsaetze[index] ?? ''
      }
      neueAbsaetze[index] = text.trim()
      if (leitsatz?.trim()) neueLeitsaetze[index] = leitsatz.trim()
    }
    setEntwurf((alt) => ({ ...alt, absaetze: neueAbsaetze, leitsaetze: neueLeitsaetze }))
    setVorherLeit(sicherungLeit)
    setVorher(sicherung)
    setMarkiert({})
  }

  function rueckgaengig(index: number) {
    absatzText(index, vorher[index])
    setEntwurf((alt) => ({ ...alt, leitsaetze: alt.leitsaetze.map((l, i) => (i === index ? (vorherLeit[index] ?? l) : l)) }))
    setVorher((alt) => {
      const neu = { ...alt }
      delete neu[index]
      return neu
    })
  }

  async function speichern() {
    setSpeichert(true)
    const ok = await onSpeichern(teile)
    setSpeichert(false)
    if (ok) setVorher({})
  }

  /** Änderungen von Hand zuerst speichern – die KI überarbeitet den gespeicherten Stand. */
  async function ganzNeuSchreiben(kreativitaet: Kreativitaet, wuensche: string) {
    // Vor dem ersten await, sonst blockiert der Browser den Ton (kein Klick mehr in der Aufrufkette).
    starteMaschinenTon()
    if (geaendert) {
      setSpeichert(true)
      const ok = await onSpeichern(teile)
      setSpeichert(false)
      if (!ok) {
        stoppeMaschinenTon()
        return
      }
    }
    onNeuSchreiben(kreativitaet, wuensche)
  }

  return (
    <section id="anschreiben" className="space-y-4 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Anschreiben</h2>
        <span className="text-sm text-gray-500">{woerter} Wörter im Haupttext</span>
      </div>

      <fieldset disabled={neuSchreibtGerade} className="space-y-4">
        <Eingabefeld label="Betreff">
          <input className={`${eingabeKlassen} font-semibold`} value={entwurf.betreff} onChange={(e) => feld('betreff', e.target.value)} />
        </Eingabefeld>
        <Eingabefeld label="Anrede">
          <input className={eingabeKlassen} value={entwurf.anrede} onChange={(e) => feld('anrede', e.target.value)} />
        </Eingabefeld>

        <div>
          <p className="mb-1 text-sm font-medium">Haupttext</p>
          <p className="mb-2 text-xs text-gray-500">
            Sätze direkt ändern – oder Absätze mit „✨ überarbeiten“ markieren, jeweils sagen wie, und alle auf einmal von der KI
            umschreiben lassen.
          </p>
          <div className="space-y-2">
            {entwurf.absaetze.map((absatz, index) => (
              <AbsatzBlock
                key={index}
                nr={index + 1}
                leitsatz={entwurf.leitsaetze[index]}
                text={absatz}
                onText={(t) => absatzText(index, t)}
                markiert={index in markiert}
                onMarkieren={(an) => markieren(index, an)}
                wunsch={markiert[index] ?? ''}
                onWunsch={(w) => setMarkiert((alt) => ({ ...alt, [index]: w }))}
                arbeitet={kiArbeitet && index in markiert}
                vorher={vorher[index]}
                onRueckgaengig={() => rueckgaengig(index)}
              />
            ))}
          </div>

          {anzahlMarkiert > 0 && (
            <div className="sticky bottom-2 z-10 mt-3 flex flex-wrap items-center gap-3 rounded-md border border-petrol-rand bg-white p-3 shadow-md">
              {kiArbeitet ? (
                <span className="flex items-center gap-2 text-sm text-petrol" role="status">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-petrol border-t-transparent" />
                  <span className="text-schimmer">{anzahlMarkiert === 1 ? 'Absatz wird' : `${anzahlMarkiert} Absätze werden`} überarbeitet …</span>
                </span>
              ) : (
                <>
                  <span className="text-sm">
                    {anzahlMarkiert === 1 ? '1 Absatz' : `${anzahlMarkiert} Absätze`} markiert
                  </span>
                  <button
                    type="button"
                    onClick={markierteUmschreiben}
                    className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel"
                  >
                    ✨ Jetzt überarbeiten
                  </button>
                  <button type="button" onClick={() => setMarkiert({})} className="text-sm underline">
                    Auswahl aufheben
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <Eingabefeld label="Schlusssatz">
          <textarea
            className={`${eingabeKlassen} field-sizing-content min-h-12`}
            value={entwurf.schlusssatz}
            onChange={(e) => feld('schlusssatz', e.target.value)}
          />
        </Eingabefeld>
        <div className="grid gap-4 sm:grid-cols-2">
          <Eingabefeld label="Grußformel">
            <input className={eingabeKlassen} value={entwurf.grussformel} onChange={(e) => feld('grussformel', e.target.value)} />
          </Eingabefeld>
          <Eingabefeld label="Name unter dem Gruß">
            <input className={eingabeKlassen} value={entwurf.absender_name} onChange={(e) => feld('absender_name', e.target.value)} />
          </Eingabefeld>
        </div>

        {floskeln.length > 0 && (
          <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-medium">Das klingt nach einem generierten Brief. Diese Stellen umschreiben:</p>
            <p className="mt-1">{floskeln.join(', ')}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={speichern}
            disabled={!geaendert || speichert || gesperrt}
            className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
          >
            {speichert ? 'Wird gespeichert …' : 'Anschreiben speichern'}
          </button>
          {geaendert && !speichert && (
            <>
              <span className="text-sm text-gray-500">Ungespeicherte Änderungen</span>
              <button
                type="button"
                disabled={gesperrt}
                onClick={() => {
                  setEntwurf(zuEntwurf(gespeichert))
                  setVorher({})
                  setMarkiert({})
                }}
                className="text-sm underline"
              >
                Verwerfen
              </button>
            </>
          )}
          {!geaendert && onVorherigeWiederherstellen && (
            <button type="button" onClick={onVorherigeWiederherstellen} className="text-sm underline">
              Vorherige Fassung wiederherstellen
            </button>
          )}
        </div>
      </fieldset>

      <div id="neu-schreiben">
        <NeuSchreibenKasten startKreativitaet={startKreativitaet} laeuft={neuSchreibtGerade} onStart={ganzNeuSchreiben} />
      </div>
    </section>
  )
}
