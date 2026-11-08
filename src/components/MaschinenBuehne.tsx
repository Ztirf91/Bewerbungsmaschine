import { useSyncExternalStore } from 'react'

// Die „Bewerbungsmaschine“ als Bild bzw. Video (CLAUDE.md Abschnitt 11).
// Nur Illustration: Sie ist für Screenreader ausgeblendet; der Fortschritt steht als Text darunter (aria-live).

const ABFRAGE = '(prefers-reduced-motion: reduce)'

/**
 * Liest die System-Einstellung „Bewegung reduzieren“ und reagiert, wenn sie sich ändert.
 * useSyncExternalStore ist Reacts Weg, einen Wert von außerhalb (hier: dem Browser) sauber zu abonnieren.
 */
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

interface Props {
  /** true = Video läuft (während n8n arbeitet), false = nur Standbild */
  laeuft?: boolean
  /** Fortschrittstext unter der Maschine, wird vorgelesen */
  text?: string
  /** Zusatzzeile, z. B. vergangene Sekunden */
  unterzeile?: string
  klein?: boolean
}

export function MaschinenBuehne({ laeuft = true, text, unterzeile, klein = false }: Props) {
  const reduziert = useBewegungReduziert()
  const alsVideo = laeuft && !reduziert

  return (
    <figure className={klein ? 'max-w-md' : 'max-w-3xl'}>
      {/* weicher Rand: das Bild läuft ins Schwarz der Seite aus */}
      <div
        className="aspect-video"
        style={{
          maskImage: 'radial-gradient(ellipse 72% 70% at 50% 50%, black 62%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 72% 70% at 50% 50%, black 62%, transparent 100%)',
        }}
      >
        {alsVideo ? (
          <video
            className="h-full w-full object-cover"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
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
      {(text || unterzeile) && (
        <figcaption className="px-4 py-3 text-center" aria-live="polite">
          {text && <p className="font-medium text-[#f6ede3]">{text}</p>}
          {unterzeile && <p className="mt-1 text-sm text-[#f6ede3]/70">{unterzeile}</p>}
        </figcaption>
      )}
    </figure>
  )
}
