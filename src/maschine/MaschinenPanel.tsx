import { useSyncExternalStore } from 'react'
import { DrehRegler } from './DrehRegler'
import { useMaschine, type Station } from './maschine'

// Die große Maschine. Standbild, solange nichts passiert; Video, während die KI arbeitet.
// Bedienbar sind die Teile der Maschine selbst: Beim Überfahren leuchten sie auf und zeigen, was sie tun.
// Alles sind echte Bedienelemente (button bzw. slider) – und jede Funktion gibt es auch im Formular.

/** Bereich jeder Station im Bild (links, oben, Breite, Höhe in Prozent), am Standbild 1280×720 abgemessen. */
const BEREICH: Record<Exclude<Station, 'regler'>, [number, number, number, number]> = {
  trichter: [18.4, 15.3, 16, 27],
  scanner: [40.6, 15.3, 15.6, 34],
  filter: [27, 61.8, 12.1, 22.2],
  ausgabe: [65.2, 61.1, 12.9, 18.8],
}

const ABFRAGE = '(prefers-reduced-motion: reduce)'

function useBewegungReduziert() {
  return useSyncExternalStore(
    (melden) => {
      const liste = window.matchMedia(ABFRAGE)
      liste.addEventListener('change', melden)
      return () => liste.removeEventListener('change', melden)
    },
    () => window.matchMedia(ABFRAGE).matches,
  )
}

/** Weicher Rand: Das Bild läuft ins Schwarz der Seite aus, man sieht keine Bildkante. */
const AUSBLENDEN = 'radial-gradient(ellipse 72% 70% at 50% 50%, black 62%, transparent 100%)'

export function MaschinenPanel() {
  const { arbeitet, status, knoepfe, regler } = useMaschine()
  const reduziert = useBewegungReduziert()
  const alsVideo = arbeitet && !reduziert
  const stationen = (Object.keys(BEREICH) as (keyof typeof BEREICH)[]).filter((s) => knoepfe[s])
  const bedienbar = stationen.length > 0 || regler

  return (
    <figure className="w-full">
      <div className="relative aspect-video w-full">
        <div className="absolute inset-0" style={{ maskImage: AUSBLENDEN, WebkitMaskImage: AUSBLENDEN }}>
          {alsVideo ? (
            <video
              className="h-full w-full object-cover"
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              poster="/media/maschine-poster.jpg"
              aria-hidden="true"
            >
              <source src="/media/maschine-loop.webm" type="video/webm" />
              <source src="/media/maschine-loop.mp4" type="video/mp4" />
            </video>
          ) : (
            <img src="/media/maschine-poster.jpg" alt="" className="h-full w-full object-cover" />
          )}
        </div>

        {/* Bedienteile nur auf großen Bildschirmen – auf dem Handy wären sie zu klein. */}
        <div className="hidden lg:block">
          {stationen.map((station) => {
            const knopf = knoepfe[station]!
            const [links, oben, breite, hoehe] = BEREICH[station]
            return (
              <button
                key={station}
                type="button"
                onClick={knopf.onClick}
                disabled={arbeitet}
                aria-label={knopf.wert ? `${knopf.titel}: ${knopf.wert}` : knopf.titel}
                style={{ left: `${links}%`, top: `${oben}%`, width: `${breite}%`, height: `${hoehe}%` }}
                className="group absolute rounded-2xl transition hover:bg-orange/10 hover:shadow-[0_0_28px_rgb(232_121_43/0.55)] focus-visible:bg-orange/10 focus-visible:shadow-[0_0_28px_rgb(232_121_43/0.55)] focus-visible:outline-none disabled:pointer-events-none"
              >
                <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded bg-black/85 px-2 py-0.5 text-xs whitespace-nowrap text-creme opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                  {knopf.titel}
                  {knopf.wert && <span className="text-orange"> · {knopf.wert}</span>}
                </span>
              </button>
            )
          })}
          {regler && <DrehRegler regler={regler} gesperrt={arbeitet} />}
        </div>
      </div>

      <figcaption className="mt-2 min-h-6 text-center text-sm text-creme/70" aria-live="polite">
        {arbeitet ? (
          <span className="font-medium text-creme">{status ?? 'Die Maschine arbeitet …'}</span>
        ) : (
          bedienbar && (
            <span className="hidden lg:inline">Fahr mit der Maus über die Maschine – die leuchtenden Teile kannst du bedienen.</span>
          )
        )}
      </figcaption>
    </figure>
  )
}
