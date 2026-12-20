import { useState } from 'react'
import type { Arm, BildPunkt, Herkunft, KonflikteErfolg, PunktEinordnung, Regal } from '../types'
import { ARME, HERKUNFT_WERTE, REGALE, UNVERHANDELBAR_MAX } from '../types'
import { armeOffen, wuensche } from './bild'
import { knopfLeise } from './klassen'

const ARM_TEXT: Record<Arm, { name: string; meint: string }> = {
  persoenlich: { name: 'Persönlich', meint: 'Was dich erfüllt und worin du gut sein willst.' },
  sozial: { name: 'Sozial', meint: 'Ansehen, Zugehörigkeit, was andere von dir halten.' },
  lebensstil: { name: 'Lebensstil', meint: 'Wie dein Alltag aussehen soll: Zeit, Ort, Freiheit.' },
  moralisch: { name: 'Moralisch', meint: 'Wem oder was deine Arbeit nützen soll.' },
  praktisch: { name: 'Praktisch', meint: 'Geld, Sicherheit, was du zum Leben brauchst.' },
}

const REGAL_TEXT: Record<Regal, { name: string; meint: string }> = {
  unverhandelbar: { name: 'Unverhandelbar', meint: `Ohne das geht es nicht. Höchstens ${UNVERHANDELBAR_MAX}.` },
  oben: { name: 'Ganz oben', meint: 'Danach suchst du aus.' },
  mitte: { name: 'Mitte', meint: 'Schön, wenn es dabei ist.' },
  unten: { name: 'Unten', meint: 'Nur, wenn es nichts kostet.' },
  weg: { name: 'Weg damit', meint: 'Ein Wunsch, dem du bewusst nicht folgst.' },
}

const HERKUNFT_NAME: Record<Herkunft, string> = {
  meins: 'Meiner',
  uebernommen: 'Von anderen übernommen',
  unklar: 'Weiß ich nicht',
}

const auswahl = 'rounded-md border border-gray-300 bg-white px-2 py-1 text-sm disabled:opacity-50'

interface Props {
  punkte: BildPunkt[]
  onEinordnen: (id: string, einordnung: PunktEinordnung) => void
  /** Die KI sucht Zielkonflikte in der Rangfolge. null, wenn es nicht geklappt hat. */
  onKonflikte: () => Promise<KonflikteErfolg | null>
  konflikteLaufen: boolean
  gesperrt: boolean
}

/**
 * Freiwilliger Tiefgang zur Want-Box: Wünsche nach Gewicht ordnen, den Lebensbereich benennen
 * und prüfen, wessen Wunsch es ist. Wer das überspringt, verliert nichts. Der Coach arbeitet dann ohne Rangfolge.
 */
export function Rangfolge({ punkte, onEinordnen, onKonflikte, konflikteLaufen, gesperrt }: Props) {
  const [konflikte, setKonflikte] = useState<KonflikteErfolg | null>(null)
  const liste = wuensche(punkte)
  const einsortiert = liste.filter((punkt) => punkt.regal)
  const unverhandelbar = liste.filter((punkt) => punkt.regal === 'unverhandelbar').length
  const offen = armeOffen(punkte)

  async function suchen() {
    const ergebnis = await onKonflikte()
    if (ergebnis) setKonflikte(ergebnis)
  }

  return (
    <details className="rounded-lg border border-gray-200 bg-white p-4">
      <summary className="cursor-pointer font-semibold">
        Tiefgang (freiwillig): Was wiegt wie schwer?
        {einsortiert.length > 0 && <span className="ml-2 text-sm font-normal text-gray-500">{einsortiert.length} einsortiert</span>}
      </summary>

      <div className="mt-3 space-y-4 text-sm">
        <p className="text-gray-700">
          Nicht alle Wünsche lassen sich gleichzeitig erfüllen. Wer sie nicht ordnet, lässt den lautesten gewinnen. Sortier
          hier ein, was im Zweifel vorgeht. Die Richtungen im Zielpool richten sich danach: Unverhandelbares darf keine
          Idee verletzen, „Weg damit“ zählt nicht mehr mit.
        </p>

        {liste.length === 0 ? (
          <p className="rounded-md bg-gray-50 px-3 py-2 text-gray-700">
            Dafür braucht es bestätigte Punkte im Bild von dir (Interesse, Antrieb, Rahmen, Grenzen). Beantworte oben ein
            paar Fragen und bestätige, was stimmt.
          </p>
        ) : (
          <>
            <div className="rounded-md bg-papier/40 p-3">
              <p className="font-medium">Fünf Lebensbereiche, aus denen Wünsche kommen</p>
              <ul className="mt-1 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                {ARME.map((arm) => (
                  <li key={arm} className={offen.includes(arm) ? 'text-gray-500' : ''}>
                    <span className="font-medium">{ARM_TEXT[arm].name}.</span> {ARM_TEXT[arm].meint}
                    {offen.includes(arm) && ' Noch nichts dazu.'}
                  </li>
                ))}
              </ul>
              {offen.length > 0 && einsortiert.length > 0 && (
                <p className="mt-2 text-gray-600">
                  Zu den leeren Bereichen fragt die KI im Gespräch oben gezielt nach. Ein leerer Bereich ist oft ein Wunsch,
                  den man sich nicht eingesteht.
                </p>
              )}
            </div>

            {([undefined, ...REGALE] as (Regal | undefined)[]).map((regal) => {
              const imRegal = liste.filter((punkt) => punkt.regal === regal)
              if (imRegal.length === 0 && regal === undefined) return null
              return (
                <section key={regal ?? 'ohne'} className="space-y-2">
                  <h3 className="font-titel text-base font-semibold text-petrol-dunkel">
                    {regal ? REGAL_TEXT[regal].name : 'Noch nicht einsortiert'}
                    {regal && <span className="ml-2 font-sans text-xs font-normal text-gray-500">{REGAL_TEXT[regal].meint}</span>}
                  </h3>
                  {imRegal.length === 0 ? (
                    <p className="text-gray-500">Leer.</p>
                  ) : (
                    <ul className="space-y-2">
                      {imRegal.map((punkt) => (
                        <li key={punkt.id} className="rounded-md border border-gray-200 p-2">
                          <p>{punkt.text}</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <label>
                              <span className="sr-only">Gewicht</span>
                              <select
                                value={punkt.regal ?? ''}
                                onChange={(event) => onEinordnen(punkt.id, { regal: event.target.value as Regal | '' })}
                                disabled={gesperrt}
                                className={auswahl}
                              >
                                <option value="">Gewicht wählen …</option>
                                {REGALE.map((wert) => (
                                  <option
                                    key={wert}
                                    value={wert}
                                    disabled={wert === 'unverhandelbar' && punkt.regal !== wert && unverhandelbar >= UNVERHANDELBAR_MAX}
                                  >
                                    {REGAL_TEXT[wert].name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              <span className="sr-only">Lebensbereich</span>
                              <select
                                value={punkt.arm ?? ''}
                                onChange={(event) => onEinordnen(punkt.id, { arm: event.target.value as Arm | '' })}
                                disabled={gesperrt}
                                className={auswahl}
                              >
                                <option value="">Lebensbereich …</option>
                                {ARME.map((wert) => (
                                  <option key={wert} value={wert}>
                                    {ARM_TEXT[wert].name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              <span className="sr-only">Wessen Wunsch ist das?</span>
                              <select
                                value={punkt.herkunft ?? ''}
                                onChange={(event) => onEinordnen(punkt.id, { herkunft: event.target.value as Herkunft | '' })}
                                disabled={gesperrt}
                                className={auswahl}
                              >
                                <option value="">Wessen Wunsch?</option>
                                {HERKUNFT_WERTE.map((wert) => (
                                  <option key={wert} value={wert}>
                                    {HERKUNFT_NAME[wert]}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                          {punkt.herkunft === 'uebernommen' && punkt.regal && punkt.regal !== 'weg' && punkt.regal !== 'unten' && (
                            <p className="mt-2 text-xs text-orange-800">
                              Übernommen und trotzdem weit oben. Frag dich einmal: Warum will ich das? Und warum das? Wenn am
                              Ende „weil man das so macht“ oder ein Name steht, gehört es vielleicht weiter nach unten.
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )
            })}

            {unverhandelbar >= UNVERHANDELBAR_MAX && (
              <p className="text-xs text-gray-500">
                {UNVERHANDELBAR_MAX} unverhandelbare Wünsche sind die Obergrenze. Mit jedem weiteren bleibt kaum eine Richtung
                übrig, die alle erfüllt.
              </p>
            )}

            <div className="space-y-2">
              <button type="button" onClick={() => void suchen()} disabled={gesperrt || einsortiert.length < 3} className={knopfLeise}>
                {konflikteLaufen ? 'Die KI sucht …' : 'Zielkonflikte zeigen'}
              </button>
              {einsortiert.length < 3 && <p className="text-xs text-gray-500">Ab drei einsortierten Wünschen.</p>}
              {konflikte && (
                <div className="space-y-3 rounded-md border border-gray-200 bg-papier/40 p-3">
                  <p className="text-xs font-medium text-orange-800">Lesart der KI. Welcher Wunsch gewinnt, entscheidest du.</p>
                  {konflikte.konflikte.length === 0 && <p>Kein klarer Konflikt in deiner Rangfolge.</p>}
                  {konflikte.konflikte.map((konflikt, index) => (
                    <div key={index}>
                      <p className="font-medium">
                        „{konflikt.a}“ gegen „{konflikt.b}“
                      </p>
                      <p className="mt-1">{konflikt.warum}</p>
                      <p className="mt-1 text-petrol-dunkel">{konflikt.frage}</p>
                    </div>
                  ))}
                  {konflikte.hinweis && <p className="text-gray-700">{konflikte.hinweis}</p>}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </details>
  )
}
