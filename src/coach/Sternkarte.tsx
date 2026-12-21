import type { Idee, Strecke } from '../types'
import { PFAD_RICHTWERT } from '../types'
import { STRECKE_NAME } from './beschriftung'

/** Wo auf der Bahn Punkt A und der Stern liegen, in Prozent der Breite. */
const A_LINKS = 4
const STERN_BEI: Record<Strecke, number> = { kurz: 38, laenger: 67, sehr_lang: 95 }

/**
 * Eine Bahn: links Punkt A (du heute), rechts der Stern, dazwischen die Etappen als Punkte.
 * Je länger die Strecke, desto weiter rechts steht der Stern. Eigene, schlichte Zeichnung –
 * die Idee von Stern und Entfernung stammt aus Tim Urbans Text, die Grafik nicht.
 */
export function Bahn({ strecke, etappen, haupt = false }: { strecke: Strecke; etappen: { text: string; erledigt: boolean }[]; haupt?: boolean }) {
  const stern = STERN_BEI[strecke]
  const erledigt = etappen.filter((etappe) => etappe.erledigt).length
  // Der Fortschritt reicht bis zur letzten erledigten Etappe.
  const stand = etappen.length > 0 ? A_LINKS + ((stern - A_LINKS) * erledigt) / (etappen.length + 1) : A_LINKS
  return (
    <div className="relative h-10" aria-hidden="true">
      <div className="absolute top-1/2 right-1 left-1 border-t-2 border-dashed border-gray-200" />
      <div className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-gray-400" style={{ left: `${A_LINKS}%`, width: `${stern - A_LINKS}%` }} />
      <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-petrol" style={{ left: `${A_LINKS}%`, width: `${stand - A_LINKS}%` }} />
      <span
        className="absolute top-1/2 flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-petrol-dunkel text-xs font-semibold text-white"
        style={{ left: `${A_LINKS}%` }}
      >
        A
      </span>
      {etappen.map((etappe, index) => (
        <span
          key={index}
          title={etappe.text}
          className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
            etappe.erledigt ? 'border-petrol bg-petrol' : 'border-gray-400 bg-white'
          }`}
          style={{ left: `${A_LINKS + ((stern - A_LINKS) * (index + 1)) / (etappen.length + 1)}%` }}
        />
      ))}
      <span
        className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 leading-none ${haupt ? 'text-3xl text-orange' : 'text-2xl text-petrol'}`}
        style={{ left: `${stern}%` }}
      >
        ★
      </span>
    </div>
  )
}

/**
 * Alle Ziele aus dem Zielpool auf einen Blick: wie weit jeder Stern von Punkt A entfernt ist
 * und wie viele Etappen schon geschafft sind. Pfade stehen oben, der Hauptpfad zuerst.
 */
export function Sternkarte({ ziele }: { ziele: Idee[] }) {
  return (
    <section id="sternkarte" className="scroll-mt-24 space-y-3 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-semibold">Deine Sternkarte</h2>
        {ziele.length > 0 && (
          <p className="mt-1 text-sm text-gray-600">
            Du startest links bei A. Jeder Stern ist ein Ziel, die Punkte sind deine Etappen.
            Die Länge der Bahn zeigt die geschätzte Entfernung. {PFAD_RICHTWERT} Ziele sind ein Richtwert.
          </p>
        )}
      </div>

      {ziele.length === 0 ? (
        <p className="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">
          Noch kein Stern. Entwickle im{' '}
          <a href="#gespraech" className="font-medium text-petrol underline">
            Gespräch mit dem Coach
          </a>{' '}
          Ziele oder lass dir unten Richtungen vorschlagen.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {ziele.map((ziel) => {
            const erledigt = ziel.etappen.filter((etappe) => etappe.erledigt).length
            const naechste = ziel.etappen.find((etappe) => !etappe.erledigt)
            return (
              <li key={ziel.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="font-semibold">
                    {ziel.titel}
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${ziel.pfad_seit ? 'bg-petrol-hell text-petrol-dunkel' : 'bg-gray-100 text-gray-600'}`}>
                      {ziel.pfad_haupt ? 'Hauptpfad' : ziel.pfad_seit ? 'Pfad' : 'im Zielpool'}
                    </span>
                  </p>
                  <p className="text-xs text-gray-600">
                    {STRECKE_NAME[ziel.strecke]}
                    {ziel.etappen.length > 0 && ` · ${erledigt} von ${ziel.etappen.length} Etappen`}
                  </p>
                </div>
                <Bahn strecke={ziel.strecke} etappen={ziel.etappen} haupt={ziel.pfad_haupt} />
                <p className="text-sm text-gray-700">
                  <span className="font-medium">Stern. </span>
                  {ziel.stern_satz}
                </p>
                <p className="mt-1 text-sm text-gray-600">
                  {naechste ? (
                    <>
                      <span className="font-medium text-gray-800">Nächste Etappe: </span>
                      {naechste.text}
                    </>
                  ) : ziel.etappen.length > 0 ? (
                    'Alle Etappen geschafft.'
                  ) : ziel.pfad_seit ? (
                    'Noch keine Strategie. Unten am Pfad lassen sich Etappen entwickeln.'
                  ) : (
                    'Noch keine Strategie. Leg das Ziel als Pfad fest, dann entwickelst du die Etappen.'
                  )}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
