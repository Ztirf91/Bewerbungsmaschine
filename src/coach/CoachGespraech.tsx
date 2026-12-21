import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { formatiereDatumZeit } from '../lib/datum'
import type { CoachGespraech as Gespraech, ZielVorschlag } from '../types'
import { STRECKE_NAME } from './beschriftung'
import { Bahn } from './Sternkarte'
import { MERKZETTEL_MAX, VERLAUF_MAX } from './daten'
import { feld, knopf, knopfLeise } from './klassen'

/** Einstiege und Themen. Ein Klick legt den Text ins Feld, abgeschickt wird er erst von der Person. */
const THEMEN = [
  'Stell mir Fragen, um mich kennenzulernen.',
  'Hilf mir herauszufinden, was ich wirklich will.',
  'Welche Arbeit wird gebraucht, die zu mir passen könnte?',
  'Wie verändert KI meinen Beruf in den nächsten Jahren?',
  'Wie hat sich Arbeit früher verändert, und was heißt das jetzt für mich?',
  'Ich schwanke zwischen zwei Richtungen. Hilf mir, sie zu vergleichen.',
  'Entwickle mit mir Ziele und eine Strategie dahin.',
  'Was spricht gegen mein Ziel? Halt dagegen.',
]

/** Überschriften, die der Coach im Merkzettel verwendet. Sie werden hervorgehoben. */
const ZETTEL_TITEL = ['Über dich', 'Über die Arbeitswelt', 'Offene Fragen', 'Vereinbart']

interface Props {
  gespraech: Gespraech
  /** Schickt die Nachricht. true, wenn eine Antwort kam. Dann leert sich das Eingabefeld. */
  onSenden: (text: string) => Promise<boolean>
  onMerkzettel: (text: string) => void
  /** Legt das Ziel, das der Coach in der Nachricht mit diesem Index vorgeschlagen hat, in den Zielpool. */
  onZiel: (index: number) => void
  /** Index der Nachricht, deren Ziel gerade gespeichert wird. */
  zielSpeichert: number | null
  onLeeren: () => void
  arbeitet: boolean
  speichert: boolean
  gesperrt: boolean
  /** Hinweis, wenn die Tabelle für das Gespräch noch fehlt. Dann gilt es nur bis zum Neuladen. */
  hinweis: string | null
  /** Warum die letzte Nachricht nicht ankam. Steht im Gespräch, direkt über dem Eingabefeld. */
  fehler: string | null
  /** Wie viele Punkte die letzte Antwort ins Bild gelegt hat. */
  neuePunkte: number
}

/**
 * Das offene Gespräch mit dem Coach: über die Person und über das, was die Welt braucht.
 * Links das Gespräch, rechts der Merkzettel. Was sich zeigt, landet an zwei Stellen: als Vermutung im Bild
 * von dir (dort bestätigt oder verwirft die Person) und im Merkzettel, den der Coach fortschreibt.
 */
export function CoachGespraech({
  gespraech,
  onSenden,
  onMerkzettel,
  onZiel,
  zielSpeichert,
  onLeeren,
  arbeitet,
  speichert,
  gesperrt,
  hinweis,
  fehler,
  neuePunkte,
}: Props) {
  const [notizOffen, setNotizOffen] = useState(false)
  const [eingabe, setEingabe] = useState('')
  const verlaufKasten = useRef<HTMLDivElement>(null)
  const feldRef = useRef<HTMLTextAreaElement>(null)
  const folgen = useRef(true)
  const themenRef = useRef<HTMLDetailsElement>(null)
  const leer = gespraech.verlauf.length === 0
  const letzte = gespraech.verlauf.at(-1)
  const zuLang = eingabe.trim().length > 4000

  // Bei langen Antworten den Anfang zeigen. Wer frühere Nachrichten liest, bleibt an der Lesestelle.
  useEffect(() => {
    const kasten = verlaufKasten.current
    if (!kasten || !folgen.current) return
    const antwort = kasten.querySelector<HTMLElement>('[data-letzte]')
    kasten.scrollTop = antwort && letzte?.rolle === 'coach' ? antwort.offsetTop : kasten.scrollHeight
  }, [letzte?.am, letzte?.rolle])

  async function senden() {
    const text = eingabe.trim()
    if (!text || zuLang || arbeitet || gesperrt || notizOffen) return
    folgen.current = true
    if (await onSenden(text)) setEingabe('')
  }

  function taste(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.shiftKey) return
    if (!event.ctrlKey && !event.metaKey && window.matchMedia('(pointer: coarse)').matches) return
    event.preventDefault()
    void senden()
  }

  function themaWaehlen(thema: string) {
    setEingabe((alt) => alt.trim() ? `${alt}\n${thema}` : thema)
    if (themenRef.current) themenRef.current.open = false
    feldRef.current?.focus()
  }

  return (
    <section id="gespraech" className="scroll-mt-24 space-y-3">
      {hinweis && <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">{hinweis}</p>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,28%)] lg:gap-8">
        <div className="min-w-0">
          {leer ? (
            <div className="space-y-2 pb-5">
              <h2 className="font-titel text-2xl leading-tight text-petrol-dunkel">Was beschäftigt dich gerade?</h2>
              <p className="max-w-prose leading-relaxed text-gray-700">
                Erzähl mir, wo du beruflich stehst. Wir können gemeinsam herausfinden, was dir wichtig ist und welche Arbeit dazu passt.
              </p>
            </div>
          ) : (
            <h2 className="sr-only">Dein Gespräch</h2>
          )}
          <div
            ref={verlaufKasten}
            onScroll={({ currentTarget: box }) => {
              folgen.current = box.scrollHeight - box.clientHeight - box.scrollTop < 64
            }}
            className="relative max-h-[min(34rem,50dvh)] space-y-6 overflow-y-auto pe-2 empty:hidden"
            role="log"
            aria-label="Gesprächsverlauf"
            tabIndex={0}
          >
            {gespraech.verlauf.map((nachricht, index) => (
              <div key={`${nachricht.am}-${index}`} data-letzte={nachricht === letzte ? '' : undefined} className="space-y-2">
                <Nachricht rolle={nachricht.rolle} text={nachricht.text} />
                {nachricht.ziel && (
                  <ZielKarte
                    ziel={nachricht.ziel}
                    uebernommen={nachricht.ziel_uebernommen === true}
                    onUebernehmen={() => onZiel(index)}
                    speichert={zielSpeichert === index}
                    gesperrt={arbeitet || gesperrt || notizOffen}
                  />
                )}
              </div>
            ))}
            {neuePunkte > 0 && !arbeitet && (
              <p className="rounded-md bg-petrol-hell px-3 py-2 text-sm text-petrol-dunkel">
                {neuePunkte === 1 ? 'Ein neuer Punkt liegt' : `${neuePunkte} neue Punkte liegen`} im Bild von dir.{' '}
                <a href="#du" className="font-medium underline">Ansehen und bestätigen</a>
              </p>
            )}
          </div>

          {(arbeitet || speichert || notizOffen) && (
            <p role="status" className="mt-4 text-sm text-petrol">
              {notizOffen ? 'Speichere oder verwirf zuerst deine Änderungen am Merkzettel.' :
                speichert || (arbeitet && letzte?.rolle === 'coach') ? 'Änderungen werden gespeichert …' : 'Der Coach arbeitet an deiner Antwort …'}
            </p>
          )}
          {fehler && !arbeitet && (
            <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
              {fehler} Deine Nachricht bleibt im Feld. Du kannst sie erneut senden.
            </p>
          )}

          <div className={`space-y-2 ${leer ? '' : 'mt-5 border-t border-tinte/15 pt-5'}`}>
            <label htmlFor="coach-eingabe" className="block text-sm font-medium">
              Deine Nachricht an den KI-Coach
            </label>
            <textarea
              ref={feldRef}
              id="coach-eingabe"
              value={eingabe}
              onChange={(event) => setEingabe(event.target.value)}
              onKeyDown={taste}
              rows={3}
              aria-describedby="coach-hilfe"
              aria-invalid={zuLang}
              className={`${feld} block max-h-[40dvh] min-h-24 resize-y [field-sizing:content]`}
              readOnly={arbeitet}
              placeholder="Ich möchte mich beruflich verändern, weil …"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p id="coach-hilfe" className="text-sm text-gray-600">
                {zuLang ? (
                  <span role="alert" className="text-red-800">Bitte um {eingabe.trim().length - 4000} Zeichen kürzen.</span>
                ) : eingabe.length >= 3500 ? (
                  `${eingabe.trim().length} von 4.000 Zeichen`
                ) : (
                  <span className="pointer-coarse:hidden">Enter sendet · Umschalt + Enter für eine neue Zeile</span>
                )}
              </p>
              <button type="button" onClick={() => void senden()} disabled={gesperrt || arbeitet || notizOffen || zuLang || !eingabe.trim()} className={`${knopf} ms-auto`}>
                {arbeitet ? 'Bitte warten …' : fehler ? 'Erneut senden' : 'Senden'}
              </button>
            </div>

            <details ref={themenRef} className="text-sm">
              <summary className="cursor-pointer py-3 font-medium text-petrol">{leer ? 'Ideen für den Einstieg' : 'Weitere Gesprächsideen'}</summary>
              <p className="mb-2 text-gray-600">Wähle eine Frage, um sie deiner Nachricht hinzuzufügen.</p>
              <Themen themen={THEMEN} onWahl={themaWaehlen} gesperrt={gesperrt || arbeitet} />
            </details>
            {!leer && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-tinte/15 py-2 text-sm text-gray-600">
                <span>Verlauf · bis zu {VERLAUF_MAX} Nachrichten</span>
                <button type="button" onClick={onLeeren} disabled={arbeitet || gesperrt || notizOffen} className="py-2 underline disabled:opacity-50">
                  Verlauf leeren
                </button>
              </div>
            )}
          </div>
        </div>

        <Merkzettel gespraech={gespraech} onOffen={setNotizOffen} onSpeichern={onMerkzettel} gesperrt={arbeitet || gesperrt} />
      </div>
    </section>
  )
}

function Nachricht({ rolle, text }: { rolle: 'du' | 'coach'; text: string }) {
  if (rolle === 'du') {
    return (
      <div className="ms-auto w-fit max-w-[min(90%,65ch)] rounded-lg bg-petrol-hell px-4 py-3 text-tinte">
        <p className="mb-1 text-sm font-semibold text-petrol-dunkel">Du</p>
        <p className="whitespace-pre-wrap">{text}</p>
      </div>
    )
  }
  return (
    <div className="max-w-prose space-y-2 leading-relaxed">
      <p className="text-sm font-semibold text-petrol">Karrierecoach</p>
      {text.trim().split(/\n\s*\n/).map((absatz, index) => {
        const zeilen = absatz.split('\n')
        if (zeilen.every((zeile) => /^\s*[-*•]\s+/.test(zeile))) {
          return (
            <ul key={index} className="list-disc space-y-1 ps-5 marker:text-petrol">
              {zeilen.map((zeile, i) => <li key={i}>{zeile.replace(/^\s*[-*•]\s+/, '')}</li>)}
            </ul>
          )
        }
        return (
          <p key={index} className="whitespace-pre-wrap">
            {absatz.split(/(\*\*[^*\n]+\*\*)/).map((teil, i) => (
              i % 2 ? <strong key={i}>{teil.slice(2, -2)}</strong> : teil
            ))}
          </p>
        )
      })}
    </div>
  )
}

/** Ein Ziel, das der Coach vorschlägt: Stern, Entfernung und die Etappen dorthin. Die Person entscheidet. */
function ZielKarte({
  ziel,
  uebernommen,
  onUebernehmen,
  speichert,
  gesperrt,
}: {
  ziel: ZielVorschlag
  uebernommen: boolean
  onUebernehmen: () => void
  speichert: boolean
  gesperrt: boolean
}) {
  return (
    <div className="max-w-prose space-y-2 rounded-lg border border-orange/50 bg-creme/50 p-3 text-sm">
      <p className="text-xs font-medium text-orange-800">Vorschlag für ein Ziel</p>
      <p className="text-base font-semibold">{ziel.titel}</p>
      <Bahn strecke={ziel.strecke} etappen={ziel.etappen.map((text) => ({ text, erledigt: false }))} />
      <p className="text-xs text-gray-600">{STRECKE_NAME[ziel.strecke]}</p>
      <p>
        <span className="font-medium">Stern. </span>
        {ziel.stern_satz}
      </p>
      {ziel.weil && (
        <p>
          <span className="font-medium">Warum diese Länge. </span>
          {ziel.weil}
        </p>
      )}
      {ziel.etappen.length > 0 && (
        <div>
          <p className="font-medium">Strategie</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5">
            {ziel.etappen.map((etappe, index) => (
              <li key={index}>{etappe}</li>
            ))}
          </ol>
        </div>
      )}
      {uebernommen ? (
        <p className="text-petrol-dunkel">
          Liegt in deinem Zielpool.{' '}
          <a href="#sternkarte" className="font-medium underline">
            Zur Sternkarte
          </a>
        </p>
      ) : (
        <button type="button" onClick={onUebernehmen} disabled={gesperrt || speichert} className={knopf}>
          {speichert ? 'Wird angelegt …' : 'In den Zielpool legen'}
        </button>
      )}
    </div>
  )
}

function Themen({ themen, onWahl, gesperrt }: { themen: string[]; onWahl: (thema: string) => void; gesperrt: boolean }) {
  return (
    <div className="divide-y divide-tinte/15">
      {themen.map((thema) => (
        <button
          key={thema}
          type="button"
          onClick={() => onWahl(thema)}
          disabled={gesperrt}
          className="block min-h-11 w-full px-2 py-2 text-left text-sm text-petrol-dunkel hover:bg-petrol-hell disabled:opacity-50"
        >
          {thema}
        </button>
      ))}
    </div>
  )
}

/** Der Merkzettel zum Lesen, mit hervorgehobenen Überschriften. Bearbeiten öffnet ihn als Textfeld. */
function Merkzettel({ gespraech, onOffen, onSpeichern, gesperrt }: {
  gespraech: Gespraech
  onOffen: (offen: boolean) => void
  onSpeichern: (text: string) => void
  gesperrt: boolean
}) {
  const [entwurf, setEntwurf] = useState<string | null>(null)
  const zeilen = gespraech.merkzettel.split('\n').map((zeile) => zeile.trim()).filter(Boolean)

  return (
    <aside className="min-w-0 border-t border-tinte/15 pt-4 text-sm leading-relaxed lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6" aria-labelledby="merkzettel-titel">
      <div className="flex items-baseline justify-between gap-2">
        <h3 id="merkzettel-titel" className="font-titel text-xl font-medium text-petrol-dunkel">
          Merkzettel
        </h3>
        {entwurf === null && gespraech.merkzettel && (
          <button type="button" onClick={() => { onOffen(true); setEntwurf(gespraech.merkzettel) }} disabled={gesperrt} className="text-sm text-petrol underline disabled:opacity-50">
            Bearbeiten
          </button>
        )}
      </div>

      {entwurf !== null ? (
        <div className="mt-2 space-y-2">
          <label htmlFor="coach-merkzettel" className="sr-only">
            Merkzettel des Coachs
          </label>
          <textarea
            id="coach-merkzettel"
            value={entwurf}
            maxLength={MERKZETTEL_MAX}
            onChange={(event) => setEntwurf(event.target.value)}
            rows={14}
            className={`${feld} text-sm`}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onSpeichern(entwurf.trim())
                onOffen(false)
                setEntwurf(null)
              }}
              disabled={gesperrt}
              className={knopf}
            >
              Speichern
            </button>
            <button type="button" onClick={() => { onOffen(false); setEntwurf(null) }} className={knopfLeise}>
              Verwerfen
            </button>
          </div>
          <p className="text-xs text-gray-500">{entwurf.length} von {MERKZETTEL_MAX} Zeichen. Der Coach schreibt von hier aus weiter.</p>
        </div>
      ) : zeilen.length === 0 ? (
        <p className="mt-2 text-gray-600">
          Hier sammelt der Coach deine Erkenntnisse und offene Fragen. Du kannst seine Notizen später korrigieren.
        </p>
      ) : (
        <>
          <div className="mt-2 max-h-[30rem] space-y-1 overflow-y-auto">
            {zeilen.map((zeile, index) => {
              const ohneZeichen = zeile.replace(/^[#*\s]+|[*:\s]+$/g, '')
              if (ZETTEL_TITEL.some((titel) => ohneZeichen.toLowerCase() === titel.toLowerCase())) {
                return (
                  <p key={index} className="pt-2 text-xs font-semibold tracking-wide text-petrol uppercase first:pt-0">
                    {ohneZeichen}
                  </p>
                )
              }
              return (
                <p key={index} className="text-gray-800">
                  {zeile.replace(/^[-•*]\s*/, '· ')}
                </p>
              )
            })}
          </div>
          <p className="mt-3 border-t border-gray-100 pt-2 text-xs text-gray-500">
            {gespraech.aktualisiert_am && `Stand ${formatiereDatumZeit(gespraech.aktualisiert_am)}. `}
            Der Coach nutzt diese Notizen für seine Vorschläge.
          </p>
        </>
      )}
    </aside>
  )
}
