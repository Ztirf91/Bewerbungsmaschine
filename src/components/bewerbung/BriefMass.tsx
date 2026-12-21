import { useEffect, useRef } from 'react'
import type { Brief } from '../../lib/brief'
import { briefStil } from '../../lib/briefGestaltung'
import type { BriefUnterschrift } from './briefRahmen'

/**
 * A4-Vorschau des Briefs, auch ausgeblendet zum Messen: gleiche Klassen wie das PDF (index.css, „Brief“),
 * also derselbe Umbruch mit Silbentrennung. Meldet, ob der Text in die Fußzeile läuft.
 * Das sichtbare Blatt im Editor kann das nicht selbst messen, weil Eingabefelder keine Silben trennen.
 */
export function BriefMass({ sichtbar, brief, unterschrift, onZuLang }: { sichtbar: boolean; brief: Brief; unterschrift: BriefUnterschrift | null; onZuLang: (zuLang: boolean) => void }) {
  const text = useRef<HTMLDivElement>(null)
  const fuss = useRef<HTMLElement>(null)

  useEffect(() => {
    const inhalt = text.current
    if (!inhalt) return
    // Der Inhalt wächst und schrumpft mit dem Text. Bei jeder Änderung neu vergleichen.
    const beobachter = new ResizeObserver(() => {
      if (fuss.current) onZuLang(inhalt.getBoundingClientRect().bottom > fuss.current.getBoundingClientRect().top)
    })
    beobachter.observe(inhalt)
    return () => beobachter.disconnect()
  }, [onZuLang])

  return (
    <div aria-hidden={!sichtbar} className={sichtbar ? 'brief-vorschau' : 'brief-messung'}>
      <article className="brief-blatt" lang="de" style={briefStil(brief.gestaltung)}>
        <div ref={text}>
          <p className="brief-datum">{brief.datum}</p>
          <p className="brief-betreff">{brief.betreff}</p>
          <p>{brief.anrede}</p>
          {brief.absaetze.map((absatz, i) => (
            <p key={i}>{absatz}</p>
          ))}
          <p>{brief.schlusssatz}</p>
          <p className="brief-gruss">{brief.grussformel}</p>
          {unterschrift && <img alt="Deine Unterschrift" src={unterschrift.url} className="brief-unterschrift" style={{ width: `${unterschrift.breiteCm}cm`, height: `${unterschrift.hoeheCm}cm` }} />}
          <p className={unterschrift ? 'brief-name brief-name-mit-unterschrift' : 'brief-name'} style={{ marginBottom: 0 }}>
            {brief.name}
          </p>
        </div>
        <footer ref={fuss} className="brief-fuss">
          <p className="brief-fuss-name">{brief.fussName}</p>
          <p>{brief.fussKontakt}</p>
        </footer>
      </article>
    </div>
  )
}
