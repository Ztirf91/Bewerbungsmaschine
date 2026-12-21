import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { UnterschriftFehler, zeichnungAlsBild } from '../lib/unterschrift'

// Unterschrift mit Maus, Finger oder Stift zeichnen. Der Strich soll aussehen wie mit Füller geschrieben:
// schwarze Tinte, und die Strichbreite folgt dem Tempo. Langsam gezogen wird er breit, schnell gezogen schmal.
// Ein Stift mit Druckstufen bestimmt die Breite über den Druck.
// „Ruhige Hand“: Mit der Maus zittert jeder Strich, weil die Hand nicht auf dem Papier liegt. Deshalb folgt die Feder
// dem Zeiger wie an einem kurzen Faden: Sie bewegt sich erst, wenn der Zeiger sich ein Stück entfernt hat, und wird
// dann nachgezogen. Kleine Zacken verschwinden, große Bögen bleiben. Ein echter Stift braucht das nicht.

const TINTE = '#0b0b10'
/**
 * Drei Federn. Jede hat eine feinste und eine breiteste Stelle (in Pixeln der Zeichenfläche).
 * Im Brief steht die Unterschrift höchstens 6 cm breit und 1,5 cm hoch; dort ergeben diese Werte etwa 0,2 bis 0,9 mm.
 * Dünner wirkt der Strich wie ein Haar, dicker wie ein Filzstift. Deshalb gibt es nur diese drei Stufen.
 */
const FEDERN = {
  fein: { name: 'Fein', schmal: 2, breit: 4.6 },
  mittel: { name: 'Mittel', schmal: 2.8, breit: 6 },
  breit: { name: 'Breit', schmal: 3.6, breit: 7.4 },
} as const
type Feder = keyof typeof FEDERN
const MERKER = 'unterschrift-feder'
/** Länge des Fadens in Pixeln der Zeichenfläche: für die Maus länger als für den Finger. */
const FADEN = { mouse: 10, touch: 4 }
/** Zeichenfläche in CSS-Pixeln. Die echte Auflösung ist höher (siehe Aufbau), damit der Strich im Druck scharf bleibt. */
const FLAECHE = { breite: 640, hoehe: 220 }

/** Ein Punkt eines Zugs. staerke: 0 = feinste, 1 = breiteste Stelle der Feder. So lässt sich die Feder nachträglich wechseln. */
interface Punkt {
  x: number
  y: number
  staerke: number
}

interface Props {
  arbeitet: boolean
  onFertig: (bild: Blob) => void
  onAbbrechen: () => void
}

function gemerkteFeder(): Feder {
  try {
    const wert = window.localStorage.getItem(MERKER)
    if (wert === 'fein' || wert === 'mittel' || wert === 'breit') return wert
  } catch {
    // Speicher gesperrt (z. B. privates Fenster): dann gilt die mittlere Feder.
  }
  return 'mittel'
}

const breiteVon = (feder: Feder, staerke: number) => FEDERN[feder].schmal + (FEDERN[feder].breit - FEDERN[feder].schmal) * staerke

/** Zeichnet einen Zug von Anfang an: Tupfer am Ansatz, runde Bögen von Mitte zu Mitte, dünnes Auslaufen am Ende. */
function zeichneZug(ctx: CanvasRenderingContext2D, zug: Punkt[], feder: Feder, fertig: boolean) {
  if (zug.length === 0) return
  const erster = zug[0]
  ctx.beginPath()
  ctx.arc(erster.x, erster.y, breiteVon(feder, erster.staerke) / 2, 0, Math.PI * 2)
  ctx.fill()
  let mitte = { x: erster.x, y: erster.y }
  for (let i = 1; i < zug.length; i++) {
    const vorher = zug[i - 1]
    const punkt = zug[i]
    const neueMitte = { x: (vorher.x + punkt.x) / 2, y: (vorher.y + punkt.y) / 2 }
    ctx.beginPath()
    ctx.moveTo(mitte.x, mitte.y)
    ctx.quadraticCurveTo(vorher.x, vorher.y, neueMitte.x, neueMitte.y)
    ctx.lineWidth = breiteVon(feder, punkt.staerke)
    ctx.stroke()
    mitte = neueMitte
  }
  if (fertig && zug.length > 1) {
    const letzter = zug[zug.length - 1]
    ctx.beginPath()
    ctx.moveTo(mitte.x, mitte.y)
    ctx.lineTo(letzter.x, letzter.y)
    ctx.lineWidth = Math.max(FEDERN[feder].schmal, breiteVon(feder, letzter.staerke) * 0.6)
    ctx.stroke()
  }
}

export function UnterschriftZeichnen({ arbeitet, onFertig, onAbbrechen }: Props) {
  const leinwand = useRef<HTMLCanvasElement>(null)
  /** Alle Züge der Unterschrift. Der letzte ist der laufende, solange gezeichnet wird. */
  const zuege = useRef<Punkt[][]>([])
  const zeichnetGerade = useRef(false)
  const letzteZeit = useRef(0)
  const [feder, setFeder] = useState<Feder>(gemerkteFeder)
  const [ruhig, setRuhig] = useState(true)
  const [leer, setLeer] = useState(true)
  const [fehler, setFehler] = useState<string | null>(null)

  // Auflösung: dreifach, unabhängig vom Bildschirm. So wird die Unterschrift auch auf einem einfachen Monitor druckfein.
  useEffect(() => {
    const flaeche = leinwand.current
    if (!flaeche) return
    flaeche.width = FLAECHE.breite * 3
    flaeche.height = FLAECHE.hoehe * 3
    const ctx = flaeche.getContext('2d')
    if (!ctx) return
    ctx.scale(3, 3)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = TINTE
    ctx.fillStyle = TINTE
  }, [])

  /** Alles neu zeichnen, z. B. nach einem Wechsel der Feder. */
  function zeichneAlles(mit: Feder) {
    const ctx = leinwand.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, FLAECHE.breite, FLAECHE.hoehe)
    for (const zug of zuege.current) zeichneZug(ctx, zug, mit, true)
  }

  function federWaehlen(neu: Feder) {
    setFeder(neu)
    zeichneAlles(neu)
    try {
      window.localStorage.setItem(MERKER, neu)
    } catch {
      // Ohne Speicher gilt die Wahl nur für dieses Mal.
    }
  }

  /** Position des Zeigers in den Koordinaten der Zeichenfläche (sie wird auf schmalen Bildschirmen verkleinert dargestellt). */
  function ort(event: PointerEvent<HTMLCanvasElement>) {
    const rahmen = event.currentTarget.getBoundingClientRect()
    return {
      x: ((event.clientX - rahmen.left) / rahmen.width) * FLAECHE.breite,
      y: ((event.clientY - rahmen.top) / rahmen.height) * FLAECHE.hoehe,
    }
  }

  const mitDruck = (event: PointerEvent<HTMLCanvasElement>) => event.pointerType === 'pen' && event.pressure > 0

  function beginne(event: PointerEvent<HTMLCanvasElement>) {
    if (arbeitet || (event.pointerType === 'mouse' && event.button !== 0)) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const { x, y } = ort(event)
    const zug: Punkt[] = [{ x, y, staerke: mitDruck(event) ? event.pressure : 0.6 }]
    zuege.current.push(zug)
    zeichnetGerade.current = true
    letzteZeit.current = event.timeStamp
    const ctx = leinwand.current?.getContext('2d')
    // Ein Tupfer am Ansatz: Auch ein bloßer Punkt (i-Punkt) hinterlässt Tinte.
    if (ctx) zeichneZug(ctx, zug, feder, false)
    setLeer(false)
    setFehler(null)
  }

  function ziehe(event: PointerEvent<HTMLCanvasElement>) {
    const zug = zuege.current[zuege.current.length - 1]
    const ctx = leinwand.current?.getContext('2d')
    if (!zeichnetGerade.current || !zug || !ctx) return
    const vorher = zug[zug.length - 1]
    let { x, y } = ort(event)
    if (ruhig && event.pointerType !== 'pen') {
      // Die Feder hängt am Faden: Erst wenn der Zeiger weiter weg ist als der Faden lang, wird sie nachgezogen.
      const faden = event.pointerType === 'mouse' ? FADEN.mouse : FADEN.touch
      const abstand = Math.hypot(x - vorher.x, y - vorher.y)
      if (abstand <= faden) return
      x = vorher.x + ((x - vorher.x) * (abstand - faden)) / abstand
      y = vorher.y + ((y - vorher.y) * (abstand - faden)) / abstand
    }
    const strecke = Math.hypot(x - vorher.x, y - vorher.y)
    if (strecke < 0.6) return
    const tempo = strecke / Math.max(1, event.timeStamp - letzteZeit.current) // Pixel je Millisekunde
    // Langsam gezogen: breit. Schnell gezogen: fein. Ein Stift mit Druckstufen bestimmt es über den Druck.
    const ziel = mitDruck(event) ? event.pressure : Math.max(0, Math.min(1, 1 - tempo * 0.5))
    // Die Stärke ändert sich weich, sonst sähe der Strich gestuft aus.
    const punkt = { x, y, staerke: vorher.staerke * 0.72 + ziel * 0.28 }
    // Nur das neue Stück zeichnen: Bogen von der letzten Mitte zur neuen, mit dem vorigen Punkt als Stütze.
    const vorvorher = zug[zug.length - 2] ?? vorher
    ctx.beginPath()
    ctx.moveTo((vorvorher.x + vorher.x) / 2, (vorvorher.y + vorher.y) / 2)
    ctx.quadraticCurveTo(vorher.x, vorher.y, (vorher.x + x) / 2, (vorher.y + y) / 2)
    ctx.lineWidth = breiteVon(feder, punkt.staerke)
    ctx.stroke()
    zug.push(punkt)
    letzteZeit.current = event.timeStamp
  }

  function beende() {
    if (!zeichnetGerade.current) return
    zeichnetGerade.current = false
    // Einmal sauber neu zeichnen: Der Strich läuft am Ende dünn aus, wie beim Abheben der Feder.
    zeichneAlles(feder)
  }

  function leeren() {
    zuege.current = []
    leinwand.current?.getContext('2d')?.clearRect(0, 0, FLAECHE.breite, FLAECHE.hoehe)
    setLeer(true)
    setFehler(null)
  }

  async function uebernehmen() {
    if (!leinwand.current) return
    try {
      onFertig(await zeichnungAlsBild(leinwand.current))
    } catch (grund) {
      setFehler(grund instanceof UnterschriftFehler ? grund.message : 'Die Zeichnung konnte nicht übernommen werden. Bitte noch einmal versuchen.')
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-600">
        Unterschreib im Feld mit Maus, Finger oder Stift. Langsam gezogen wird der Strich breiter, schnell gezogen feiner. Die Feder
        kannst du auch nach dem Zeichnen noch wechseln. „Ruhige Hand“ glättet das Zittern der Maus: Der Strich folgt dem Zeiger mit kleinem Abstand. Für die Tastatur gibt es den Weg über ein Bild der Unterschrift.
      </p>
      <fieldset disabled={arbeitet} className="flex flex-wrap items-center gap-2 text-sm">
        <legend className="sr-only">Feder wählen</legend>
        <span className="text-gray-600" aria-hidden="true">
          Feder
        </span>
        {(Object.keys(FEDERN) as Feder[]).map((art) => (
          <button
            key={art}
            type="button"
            onClick={() => federWaehlen(art)}
            aria-pressed={feder === art}
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 ${feder === art ? 'border-petrol bg-petrol-hell font-medium text-petrol-dunkel' : 'border-gray-300 hover:border-petrol'}`}
          >
            {/* Probestrich in der mittleren Breite dieser Feder */}
            <span className="block w-6 rounded-full bg-[#0b0b10]" style={{ height: `${(FEDERN[art].schmal + FEDERN[art].breit) / 2}px` }} aria-hidden="true" />
            {FEDERN[art].name}
          </button>
        ))}
        <label className="ml-2 flex items-center gap-2">
          <input type="checkbox" checked={ruhig} onChange={(event) => setRuhig(event.target.checked)} className="h-4 w-4 accent-petrol" />
          Ruhige Hand
        </label>
      </fieldset>
      <div className="relative max-w-[640px]">
        <canvas
          ref={leinwand}
          aria-label="Feld zum Unterschreiben"
          className="block w-full cursor-crosshair touch-none rounded-md border border-gray-300 bg-white"
          style={{ aspectRatio: `${FLAECHE.breite} / ${FLAECHE.hoehe}` }}
          onPointerDown={beginne}
          onPointerMove={ziehe}
          onPointerUp={beende}
          onPointerCancel={beende}
        />
        {/* Grundlinie als Hilfe. Sie liegt über dem Feld und landet nicht im Bild. */}
        <div className="pointer-events-none absolute right-[8%] bottom-[28%] left-[8%] border-b border-dashed border-gray-300" aria-hidden="true" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void uebernehmen()}
          disabled={leer || arbeitet}
          className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
        >
          {arbeitet ? 'Wird gespeichert …' : 'Unterschrift übernehmen'}
        </button>
        <button type="button" onClick={leeren} disabled={leer || arbeitet} className="rounded-md border border-gray-300 px-3 py-2 text-sm disabled:opacity-50">
          Neu anfangen
        </button>
        <button type="button" onClick={onAbbrechen} disabled={arbeitet} className="text-sm underline">
          Abbrechen
        </button>
      </div>
      {fehler && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          {fehler}
        </p>
      )}
    </div>
  )
}
