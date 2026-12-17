import type { Strecke } from '../types'
import { STERN_LINKS, STRECKE_NAME } from './beschriftung'

/** Eigene, schlichte Strecke. Keine Übernahme der Grafik aus der Anleitung. */
export function StreckeAnzeige({ wert }: { wert: Strecke }) {
  return (
    <div>
      <div className="relative h-10" aria-hidden="true">
        <div className="absolute top-1/2 right-2 left-2 h-0.5 -translate-y-1/2 rounded-full bg-gray-300" />
        <span className="absolute top-1/2 left-[8%] flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-petrol-dunkel text-xs font-semibold text-white">
          A
        </span>
        <span
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-xl leading-none text-petrol"
          style={{ left: STERN_LINKS[wert] }}
        >
          ★
        </span>
      </div>
      <p className="text-sm text-gray-600">{STRECKE_NAME[wert]}</p>
    </div>
  )
}
