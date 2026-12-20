import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { formatiereDatumZeit } from '../lib/datum'
import type { CoachGespraech as Gespraech, ZielVorschlag } from '../types'
import { STRECKE_NAME } from './beschriftung'
import { Bahn } from './Sternkarte'
import { MERKZETTEL_MAX } from './daten'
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
  gesperrt,
  hinweis,
  fehler,
  neuePunkte,
}: Props) {
  const [eingabe, setEingabe] = useState('')
  const verlaufKasten = useRef<HTMLDivElement>(null)
  const feldRef = useRef<HTMLTextAreaElement>(null)
  const leer = gespraech.verlauf.length === 0

  // Bei jeder neuen Nachricht ans Ende des Verlaufs rollen. Nur der Kasten rollt, nicht die Seite.
  useEffect(() => {
    const kasten = verlaufKasten.current
    if (kasten) kasten.scrollTop = kasten.scrollHeight
  }, [gespraech.verlauf.length, arbeitet, fehler])

  async function senden() {
    const text = eingabe.trim()
    if (!text || arbeitet || gesperrt) return
    if (await onSenden(text)) setEingabe('')
    feldRef.current?.focus()
  }

  function taste(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void senden()
    }
  }

  function themaWaehlen(thema: string) {
    setEingabe(thema)
    feldRef.current?.focus()
  }

  return (
    <section id="gespraech" className="scroll-mt-24 space-y-3">
      {hinweis && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">{hinweis}</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-petrol-rand bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-petrol-rand bg-petrol-hell/60 px-4 py-3">
            <CoachZeichen />
            <div>
              <h2 className="font-titel text-lg leading-tight font-semibold text-petrol-dunkel">Dein Coach</h2>
              <p className="text-xs text-gray-600">Kennt dein Bild, deine Ziele und deine Rückmeldungen. Merkt sich, was ihr besprecht.</p>
            </div>
          </div>

          <div ref={verlaufKasten} className="max-h-[34rem] min-h-64 flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
            {leer && (
              <Blase rolle="coach">
                Hallo. Ich bin dein Coach für die Frage, wohin es beruflich gehen soll. Wir klären zusammen zwei Dinge: wer du
                bist und was du willst, und was die Welt braucht. Dazu weiß ich einiges über Berufe und darüber, was KI an
                ihnen ändert. Wo ich unsicher bin, sage ich es.{'\n\n'}Womit fangen wir an?
              </Blase>
            )}
            {gespraech.verlauf.map((nachricht, index) => (
              <div key={`${nachricht.am}-${index}`} className="space-y-2">
                <Blase rolle={nachricht.rolle}>{nachricht.text}</Blase>
                {nachricht.ziel && (
                  <ZielKarte
                    ziel={nachricht.ziel}
                    uebernommen={nachricht.ziel_uebernommen === true}
                    onUebernehmen={() => onZiel(index)}
                    speichert={zielSpeichert === index}
                    gesperrt={arbeitet || gesperrt}
                  />
                )}
              </div>
            ))}
            {neuePunkte > 0 && !arbeitet && (
              <p className="mx-auto w-fit rounded-full bg-petrol-hell px-3 py-1 text-center text-xs text-petrol-dunkel">
                {neuePunkte === 1 ? 'Ein neuer Punkt liegt' : `${neuePunkte} neue Punkte liegen`} im Bild von dir.{' '}
                <a href="#du" className="font-medium underline">
                  Ansehen und bestätigen
                </a>
              </p>
            )}
            {arbeitet && (
              <div className="flex items-end gap-2" role="status">
                <CoachZeichen klein />
                <div className="flex gap-1 rounded-2xl rounded-bl-sm bg-papier/70 px-4 py-3">
                  <span className="sr-only">Der Coach denkt nach</span>
                  {[0, 1, 2].map((punkt) => (
                    <span
                      key={punkt}
                      className="size-2 rounded-full bg-petrol-mittel motion-safe:animate-bounce"
                      style={{ animationDelay: `${punkt * 150}ms` }}
                    />
                  ))}
                </div>
              </div>
            )}
            {fehler && !arbeitet && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
                Deine Nachricht kam nicht an. {fehler} Sie steht noch unten im Feld.
              </p>
            )}
          </div>

          <div className="space-y-2 border-t border-gray-200 bg-gray-50/60 px-4 py-3">
            {leer ? (
              <Themen themen={THEMEN} onWahl={themaWaehlen} gesperrt={arbeitet} />
            ) : (
              <details className="text-sm">
                <summary className="cursor-pointer text-gray-600">Themenvorschläge</summary>
                <div className="mt-2">
                  <Themen themen={THEMEN.slice(1)} onWahl={themaWaehlen} gesperrt={arbeitet} />
                </div>
              </details>
            )}
            <div className="flex items-end gap-2">
              <label htmlFor="coach-eingabe" className="sr-only">
                Deine Nachricht an den Coach
              </label>
              <textarea
                ref={feldRef}
                id="coach-eingabe"
                value={eingabe}
                onChange={(event) => setEingabe(event.target.value)}
                onKeyDown={taste}
                rows={eingabe.length > 160 || eingabe.includes('\n') ? 5 : 2}
                className={`${feld} resize-none`}
                disabled={arbeitet}
                placeholder="Schreib, was dich beschäftigt …"
              />
              <button type="button" onClick={() => void senden()} disabled={arbeitet || gesperrt || !eingabe.trim()} className={`${knopf} shrink-0`}>
                Senden
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
              <span>Enter schickt ab, Umschalt+Enter macht eine neue Zeile.</span>
              {!leer && (
                <button type="button" onClick={onLeeren} disabled={arbeitet || gesperrt} className="underline disabled:opacity-50">
                  Verlauf leeren
                </button>
              )}
            </div>
          </div>
        </div>

        <Merkzettel gespraech={gespraech} onSpeichern={onMerkzettel} gesperrt={arbeitet || gesperrt} />
      </div>
    </section>
  )
}

function CoachZeichen({ klein = false }: { klein?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-petrol font-titel font-bold text-white ${klein ? 'size-7 text-sm' : 'size-10 text-lg'}`}
    >
      C
    </span>
  )
}

function Blase({ rolle, children }: { rolle: 'du' | 'coach'; children: ReactNode }) {
  if (rolle === 'du') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-petrol px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-white">
          <span className="sr-only">Du: </span>
          {children}
        </div>
      </div>
    )
  }
  return (
    <div className="flex items-end gap-2">
      <CoachZeichen klein />
      <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-papier/70 px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-gray-900">
        <span className="sr-only">Coach: </span>
        {children}
      </div>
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
    <div className="ml-9 max-w-[85%] space-y-2 rounded-xl border border-orange/50 bg-creme/50 p-3 text-sm">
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
    <div className="flex flex-wrap gap-2">
      {themen.map((thema) => (
        <button
          key={thema}
          type="button"
          onClick={() => onWahl(thema)}
          disabled={gesperrt}
          className="rounded-full border border-petrol-rand bg-white px-3 py-1 text-left text-sm text-petrol-dunkel hover:bg-petrol-hell disabled:opacity-50"
        >
          {thema}
        </button>
      ))}
    </div>
  )
}

/** Der Merkzettel zum Lesen, mit hervorgehobenen Überschriften. Bearbeiten öffnet ihn als Textfeld. */
function Merkzettel({ gespraech, onSpeichern, gesperrt }: { gespraech: Gespraech; onSpeichern: (text: string) => void; gesperrt: boolean }) {
  const [entwurf, setEntwurf] = useState<string | null>(null)
  const zeilen = gespraech.merkzettel.split('\n').map((zeile) => zeile.trim()).filter(Boolean)

  return (
    <aside className="h-fit rounded-xl border border-gray-200 bg-white p-4 text-sm shadow-sm" aria-labelledby="merkzettel-titel">
      <div className="flex items-baseline justify-between gap-2">
        <h3 id="merkzettel-titel" className="font-titel text-base font-semibold text-petrol-dunkel">
          Merkzettel
        </h3>
        {entwurf === null && gespraech.merkzettel && (
          <button type="button" onClick={() => setEntwurf(gespraech.merkzettel)} disabled={gesperrt} className="text-xs text-petrol underline disabled:opacity-50">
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
            onChange={(event) => setEntwurf(event.target.value.slice(0, MERKZETTEL_MAX))}
            rows={14}
            className={`${feld} text-sm`}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onSpeichern(entwurf.trim())
                setEntwurf(null)
              }}
              disabled={gesperrt}
              className={knopf}
            >
              Speichern
            </button>
            <button type="button" onClick={() => setEntwurf(null)} className={knopfLeise}>
              Verwerfen
            </button>
          </div>
          <p className="text-xs text-gray-500">Deine Fassung gilt. Der Coach schreibt von hier aus weiter.</p>
        </div>
      ) : zeilen.length === 0 ? (
        <p className="mt-2 text-gray-600">
          Noch leer. Hier hält der Coach fest, was über dich klar wird, was ihr über die Arbeitswelt besprecht und was
          offen ist. So weiß er es auch beim nächsten Mal.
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
            Fließt auch in die Richtungsvorschläge ein. Stimmt etwas nicht, änder es.
          </p>
        </>
      )}
    </aside>
  )
}
