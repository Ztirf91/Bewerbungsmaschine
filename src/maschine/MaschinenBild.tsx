import { useSyncExternalStore, type ReactNode } from 'react'

// Die gemalte Bewerbungsmaschine mit Licht-Ebene darüber (CLAUDE.md Abschnitt 11).
// Das Bild bleibt unverändert; Leuchten, Schimmer und Bewegung sind ein SVG, das genau deckungsgleich
// darüberliegt. Alle Koordinaten sind Pixel im Originalbild (1536 × 1024) – deshalb viewBox="0 0 1536 1024".
// Die Animationen selbst stehen als CSS in index.css (Klassen m-…).

export const BILD_BREITE = 1536
export const BILD_HOEHE = 1024

const ABFRAGE = '(prefers-reduced-motion: reduce)'

/** Systemeinstellung „Bewegung reduzieren“ – dann gibt es nur ruhiges Licht, keine Bewegung. */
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

/** Wege der Lichtpunkte durch die Glasrohre: Trichter → Scanner, Scanner → Ausgabe. */
const ROHR_LINKS = 'M 515 372 L 515 300 A 52 52 0 0 1 567 248 L 600 248'
const ROHR_BOGEN = 'M 920 95 A 62 62 0 0 1 1044 95 L 1044 172'

interface Props {
  /** true, solange die KI schreibt: stärkeres Leuchten, Lichtpunkte in den Rohren, kreisende Bahnen um den Stern */
  arbeitet?: boolean
  /** z. B. das Drehrad – liegt im selben Koordinatenrahmen wie das Bild */
  children?: ReactNode
}

export function MaschinenBild({ arbeitet = false, children }: Props) {
  const reduziert = useBewegungReduziert()
  // Auch im Ruhezustand lebt die Maschine leicht: langsames Pulsieren der Lampen, ab und zu ein Schimmer über dem Glas.
  // Lichtpunkte, Bahnen und Funkeln gibt es weiter nur, während die KI arbeitet.
  const bewegt = !reduziert
  const klassen = ['m-licht', arbeitet ? 'm-arbeitet' : '', bewegt ? 'm-bewegt' : ''].join(' ')

  return (
    <div className="relative w-full" style={{ aspectRatio: `${BILD_BREITE} / ${BILD_HOEHE}` }}>
      {/* Warmer Schein hinter der Maschine: In der dunklen Werkstatt ist sie die Lichtquelle. */}
      <div className={`m-schein ${arbeitet ? 'm-schein-stark' : ''}`} aria-hidden="true" />
      {/* Freigestelltes Bild mit durchsichtigem Hintergrund und eigenem Schatten (aus maschine.webp erzeugt). */}
      <img src="/media/maschine-frei.webp" alt="Die Bewerbungsmaschine mit Stärken-Scanner, Floskelfilter und dem Regler „Mehr Ich“" fetchPriority="high" className="absolute inset-0 h-full w-full select-none" draggable={false} />

      <svg
        viewBox={`0 0 ${BILD_BREITE} ${BILD_HOEHE}`}
        className={`pointer-events-none absolute inset-0 h-full w-full ${klassen}`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="m-glut">
            <stop offset="0%" stopColor="#fff2c8" stopOpacity="0.95" />
            <stop offset="40%" stopColor="#ffbe5c" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ff9a2e" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="m-schimmer-verlauf" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <clipPath id="m-glas">
            <rect x="632" y="238" width="376" height="200" rx="18" />
          </clipPath>
          <clipPath id="m-papier">
            <polygon points="1095,515 1300,515 1448,728 1182,728" />
          </clipPath>
          <filter id="m-weich" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>

        {/* Leuchten: Stern, Kuppellampe, Röhren, Ausgabeschlitz, Filterspule */}
        <g className="m-glow">
          <circle className="m-puls" cx="815" cy="332" r="95" fill="url(#m-glut)" />
          <circle className="m-puls m-versatz-1" cx="790" cy="62" r="36" fill="url(#m-glut)" />
          <ellipse className="m-puls m-versatz-2" cx="1040" cy="322" rx="24" ry="50" fill="url(#m-glut)" />
          <ellipse className="m-puls m-versatz-3" cx="545" cy="625" rx="20" ry="64" fill="url(#m-glut)" />
          <ellipse className="m-puls m-versatz-1" cx="1195" cy="492" rx="110" ry="22" fill="url(#m-glut)" />
          <ellipse className="m-puls m-versatz-2 m-nur-arbeit" cx="305" cy="690" rx="46" ry="22" fill="url(#m-glut)" />
        </g>

        {/* Schimmer: ein Lichtstreif wandert über den Glaszylinder */}
        <g clipPath="url(#m-glas)">
          <rect className="m-schimmer" x="520" y="200" width="70" height="280" fill="url(#m-schimmer-verlauf)" transform="skewX(-18)" />
        </g>

        {arbeitet && bewegt && (
          <>
            {/* Kreisende Lichtbahnen um den Stern */}
            <ellipse className="m-bahn" cx="815" cy="360" rx="100" ry="14" />
            <ellipse className="m-bahn m-bahn-gegen" cx="825" cy="262" rx="92" ry="9" />

            {/* Funkeln rund um den Stern */}
            {[
              [742, 292, 0],
              [892, 300, 0.5],
              [760, 392, 1.0],
              [880, 380, 1.5],
            ].map(([x, y, verz]) => (
              <path
                key={`${x}-${y}`}
                className="m-funkeln"
                style={{ animationDelay: `${verz}s` }}
                d={`M ${x} ${y - 11} L ${x + 3} ${y - 3} L ${x + 11} ${y} L ${x + 3} ${y + 3} L ${x} ${y + 11} L ${x - 3} ${y + 3} L ${x - 11} ${y} L ${x - 3} ${y - 3} Z`}
                fill="#fff6d8"
              />
            ))}

            {/* Lichtpunkte, die durch die Glasrohre wandern */}
            {[ROHR_LINKS, ROHR_BOGEN].map((rohr, r) =>
              // Negativer Start: Die Punkte sind sofort unterwegs, statt erst nacheinander oben links aufzutauchen.
              [0, 0.55, 1.1, 1.65].map((versatz) => {
                const beginn = `-${versatz + r * 0.3}s`
                return (
                  // Warmer Schein mit hellem Kern – auf hellem Glas sichtbar, ohne grell zu wirken.
                  <g key={`${r}-${versatz}`} opacity="0">
                    <animateMotion dur="2.2s" begin={beginn} repeatCount="indefinite" path={rohr} />
                    <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.85;1" dur="2.2s" begin={beginn} repeatCount="indefinite" />
                    <circle r="15" fill="#ff9f2e" opacity="0.5" filter="url(#m-weich)" />
                    <circle r="6" fill="#fff4d6" />
                  </g>
                )
              }),
            )}

            {/* Frisch gedruckt: Lichtstreif über das Blatt in der Ausgabe */}
            <g clipPath="url(#m-papier)">
              <rect className="m-schimmer-papier" x="980" y="480" width="60" height="280" fill="url(#m-schimmer-verlauf)" transform="skewX(-25)" />
            </g>
          </>
        )}
      </svg>

      {children}
    </div>
  )
}
