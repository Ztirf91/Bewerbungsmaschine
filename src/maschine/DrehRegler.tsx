import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { STUFEN } from '../lib/kreativitaet'
import type { Kreativitaet } from '../types'
import type { Regler } from './maschine'

/** Winkel der fünf Raststriche am gemalten Regler (0° = oben, im Uhrzeigersinn positiv), am Standbild gemessen. */
const WINKEL: Record<Kreativitaet, number> = { 1: -67, 2: -34, 3: 0, 4: 34, 5: 67 }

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
 * Der „Mehr Ich“-Regler: liegt genau über dem gemalten Drehknopf und wird mit der Maus im Kreis gedreht.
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
      style={{ left: '47.38%', top: '63.54%', width: '7.6%' }}
    >
      {/* Eigener Knopf über dem gemalten – so dreht sich der Zeiger wirklich mit. */}
      <svg viewBox="-50 -50 100 100" className="h-full w-full drop-shadow-[0_2px_4px_rgb(0_0_0/0.6)]" aria-hidden="true">
        <defs>
          <radialGradient id="drehknopf" cx="40%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#3a3d3f" />
            <stop offset="70%" stopColor="#111415" />
            <stop offset="100%" stopColor="#050606" />
          </radialGradient>
        </defs>
        <circle r="47" fill="url(#drehknopf)" stroke="#5a4a3a" strokeWidth="2" />
        <circle r="34" fill="none" stroke="#2c3032" strokeWidth="1.5" />
        <g transform={`rotate(${winkel})`} style={{ transition: ziehWinkel === null ? 'transform 150ms ease-out' : 'none' }}>
          <line x1="0" y1="-8" x2="0" y2="-38" stroke="#e8792b" strokeWidth="6" strokeLinecap="round" />
        </g>
        <circle r="4" fill="#2c3032" />
      </svg>

      {/* Anzeige der Stufe beim Überfahren/Drehen */}
      <span className="pointer-events-none absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded bg-black/80 px-2 py-0.5 text-xs whitespace-nowrap text-creme opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
        {regler.wert} · {name}
      </span>
    </div>
  )
}
