import { useState } from 'react'
import { DrehRegler } from './DrehRegler'
import { MaschinenBild } from './MaschinenBild'
import { useMaschine } from './maschine'
import { maschinenTonAn, maschinenTonSchalter, setzeMaschinenTon, starteMaschinenTon, stoppeMaschinenTon } from './maschinenTon'
import { TonRegler } from './TonRegler'

// Die Maschine im Dialog „Maschine & Ton“. Ruhig leuchtend, solange nichts passiert; lebhaft, während die KI schreibt.
// Das Bild ist Illustration. Auf der Grafik bedienbar ist einzig das Drehrad „Mehr Ich“ (Kreativität),
// und das nur auf Seiten, die es anmelden – die gleiche Auswahl gibt es immer im Formular.
// Der Tonregler sitzt darunter, nicht auf dem Bild.

/** klein: nur das Bild, ohne Drehrad, Hinweis und Tonregler. Für den schmalen Streifen auf den Arbeitsseiten. */
export function MaschinenPanel({ klein = false }: { klein?: boolean }) {
  const { arbeitet, status, regler: angemeldeterRegler } = useMaschine()
  const regler = klein ? null : angemeldeterRegler
  const [tonAn, setTonAn] = useState(maschinenTonAn)

  function tonSetzen(an: boolean) {
    setzeMaschinenTon(an)
    setTonAn(an)
    if (!an) stoppeMaschinenTon(false)
    else if (arbeitet) starteMaschinenTon()
  }

  return (
    <figure className="w-full">
      <MaschinenBild arbeitet={arbeitet}>
        {/* Drehrad nur auf großen Bildschirmen – auf dem Handy wäre es zu klein. */}
        {regler && (
          <div className="hidden lg:block">
            <DrehRegler regler={regler} gesperrt={arbeitet} />
          </div>
        )}
      </MaschinenBild>

      <figcaption hidden={klein} className="mt-1 flex min-h-6 flex-col items-center gap-2 text-center text-sm text-tinte/70">
        <span aria-live="polite">
          {arbeitet ? (
            <span className="font-medium text-petrol-dunkel">{status ?? 'Die Maschine arbeitet …'}</span>
          ) : (
            regler && <span className="hidden lg:inline">Dreh am Rad „Mehr Ich“, um die Kreativität einzustellen.</span>
          )}
        </span>
        {maschinenTonSchalter() && <TonRegler an={tonAn} onAendern={tonSetzen} />}
      </figcaption>
    </figure>
  )
}
