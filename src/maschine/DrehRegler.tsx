import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { STUFEN } from '../lib/kreativitaet'
import type { Kreativitaet } from '../types'
import { BILD_BREITE, BILD_HOEHE } from './MaschinenBild'
import type { Regler } from './maschine'

/**
 * Winkel der fünf Stufen (0° = oben, im Uhrzeigersinn positiv). Die gemalte Skala reicht von etwa -72° (petrol)
 * bis +72° (orange); die Stufen liegen gleichmäßig darin.
 */
const WINKEL: Record<Kreativitaet, number> = { 1: -64, 2: -32, 3: 0, 4: 32, 5: 64 }

/** Lage des gemalten Knopfs im Bild (1536 × 1024 px): Mittelpunkt und äußerer Radius des orangen Rings. */
const MITTE_X = 757.5
const MITTE_Y = 638.5
const RING_RADIUS = 93

/** Nächste Raste zu einem beliebigen Winkel. */
function stufeZuWinkel(winkel: number): Kreativitaet {
  let beste: Kreativitaet = 3
  for (const stufe of [1, 2, 3, 4, 5] as Kreativitaet[]) {
    if (Math.abs(WINKEL[stufe] - winkel) < Math.abs(WINKEL[beste] - winkel)) beste = stufe
  }
  return beste
}

interface Props {
  regler: Regler
  gesperrt: boolean
}

/**
 * Der „Mehr Ich“-Regler: liegt genau über dem gemalten Drehknopf und wird mit der Maus (oder dem Finger) im Kreis gedreht.
 * Für Tastatur und Screenreader ist er ein Schieberegler (role="slider"): Pfeiltasten ändern die Stufe.
 */
export function DrehRegler({ regler, gesperrt }: Props) {
  const knopf = useRef<HTMLDivElement>(null)
  // Während des Ziehens folgt der Zeiger frei der Maus; beim Loslassen rastet er ein.
  const [ziehWinkel, setZiehWinkel] = useState<number | null>(null)

  function winkelAus(event: PointerEvent) {
    const rahmen = knopf.current!.getBoundingClientRect()
    const dx = event.clientX - (rahmen.left + rahmen.width / 2)
    const dy = event.clientY - (rahmen.top + rahmen.height / 2)
    // atan2(dx, -dy): 0° zeigt nach oben, positive Winkel im Uhrzeigersinn – wie beim Regler.
    const grad = (Math.atan2(dx, -dy) * 180) / Math.PI
    return Math.max(-80, Math.min(80, grad))
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (gesperrt) return
    event.currentTarget.setPointerCapture(event.pointerId)
    bewegen(event)
  }

  function bewegen(event: PointerEvent<HTMLDivElement>) {
    if (gesperrt || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const winkel = winkelAus(event)
    setZiehWinkel(winkel)
    const stufe = stufeZuWinkel(winkel)
    if (stufe !== regler.wert) regler.onAendern(stufe)
  }

  function ende() {
    setZiehWinkel(null)
  }

  function taste(event: KeyboardEvent<HTMLDivElement>) {
    if (gesperrt) return
    const schritte: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }
    if (event.key in schritte) {
      event.preventDefault()
      const neu = Math.min(5, Math.max(1, regler.wert + schritte[event.key])) as Kreativitaet
      regler.onAendern(neu)
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      regler.onAendern(event.key === 'Home' ? 1 : 5)
    }
  }

  const winkel = ziehWinkel ?? WINKEL[regler.wert]
  const name = STUFEN.find((s) => s.wert === regler.wert)?.name ?? ''

  return (
    <div
      ref={knopf}
      role="slider"
      tabIndex={gesperrt ? -1 : 0}
      aria-label="Mehr Ich – wie persönlich das Anschreiben wird"
      aria-valuemin={1}
      aria-valuemax={5}
      aria-valuenow={regler.wert}
      aria-valuetext={`${regler.wert} – ${name}`}
      aria-disabled={gesperrt}
      onPointerDown={start}
      onPointerMove={bewegen}
      onPointerUp={ende}
      onPointerCancel={ende}
      onKeyDown={taste}
      title={`Mehr Ich: ${regler.wert} · ${name} – zum Ändern drehen`}
      className={`group absolute aspect-square -translate-x-1/2 -translate-y-1/2 touch-none rounded-full select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange ${
        gesperrt ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
      }`}
      style={{ left: `${(MITTE_X / BILD_BREITE) * 100}%`, top: `${(MITTE_Y / BILD_HOEHE) * 100}%`, width: `${((2 * RING_RADIUS) / BILD_BREITE) * 100}%` }}
    >
      {/* Nur der Zeiger ist eigen gezeichnet (im Bild wurde der gemalte entfernt) – Metall und Licht bleiben stehen. */}
      <svg viewBox={`${-RING_RADIUS} ${-RING_RADIUS} ${2 * RING_RADIUS} ${2 * RING_RADIUS}`} className="h-full w-full" aria-hidden="true">
        <g transform={`rotate(${winkel})`} style={{ transition: ziehWinkel === null ? 'transform 180ms ease-out' : 'none' }}>
          <line x1="0" y1="-40" x2="0" y2="-64" stroke="#06392e" strokeWidth="6.5" strokeLinecap="round" />
          <line x1="-1.2" y1="-41" x2="-1.2" y2="-63" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      </svg>

      {/* Anzeige der Stufe beim Überfahren/Drehen */}
      <span className="pointer-events-none absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded bg-tinte/85 px-2 py-0.5 text-xs whitespace-nowrap text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
        {regler.wert} · {name}
      </span>
    </div>
  )
}
