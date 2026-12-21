import type { AnschreibenTeile, Passungsplan } from '../../types'
import { StaerkeMarke } from './StaerkeMarke'

const UMGANG_TEXT: Record<string, string> = {
  ueberbruecken: 'wird überbrückt',
  ansprechen: 'wird offen angesprochen',
  weglassen: 'bleibt weg',
}

interface Props {
  plan: Passungsplan | null
  teile: AnschreibenTeile
  floskeln: string[]
  /** Absatz, auf dem gerade Maus oder Tastatur stehen (1, 2, …). */
  absatzImBlick: number | null
  /** Notiz wird berührt: Der zugehörige Absatz auf dem Blatt leuchtet auf. */
  onZeigen: (absatz: number | null) => void
  onZumPruefen: () => void
}

/**
 * Die Anforderungen der Stelle als Notizen am Rand des Briefs. Jede zeigt auf den Absatz, der sie belegt.
 * Die Zuordnung stammt von der KI aus der letzten ganzen Fassung.
 */
export function Randnotizen({ plan, teile, floskeln, absatzImBlick, onZeigen, onZumPruefen }: Props) {
  const zuordnung = plan?.zuordnung ?? []
  const abdeckung = teile.abdeckung
  const absatzZu = (anforderung: string) => abdeckung?.find((eintrag) => eintrag.anforderung === anforderung)?.absatz ?? 0
  const fehlen = abdeckung ? zuordnung.filter((z) => !absatzZu(z.anforderung)).length : 0
  const luecken = plan?.luecken_plan ?? []

  function springeZu(absatz: number) {
    const ziel = document.getElementById(`absatz-${absatz}`)
    ziel?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    ziel?.querySelector('textarea')?.focus({ preventScroll: true })
  }

  if (zuordnung.length === 0 && floskeln.length === 0) return null

  return (
    <aside aria-label="Anforderungen der Stelle" className="space-y-3 text-sm">
      {zuordnung.length > 0 && (
        <div>
          <h3 className="font-titel text-lg font-bold text-petrol-dunkel">Was die Stelle verlangt</h3>
          <p className="mt-0.5 text-xs text-gray-700">
            {abdeckung
              ? fehlen === 0
                ? zuordnung.length === 1 ? 'Die Anforderung ist im Brief belegt. Wähle die Notiz, um zum Absatz zu springen.' : `Alle ${zuordnung.length} Anforderungen stehen im Brief. Wähle eine Notiz, um zum Absatz zu springen.`
                : `${zuordnung.length - fehlen} von ${zuordnung.length} stehen im Brief.`
              : 'Welcher Absatz was belegt, erscheint nach dem nächsten Neu-Schreiben.'}
          </p>
        </div>
      )}

      <ul className="space-y-2">
        {zuordnung.map((z) => {
          const absatz = absatzZu(z.anforderung)
          const zustand = !abdeckung ? 'offen' : absatz ? (absatzImBlick === absatz ? 'fokus' : 'belegt') : 'fehlt'
          const inhalt = (
            <>
              <span className="block font-medium">{z.anforderung}</span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <StaerkeMarke staerke={z.staerke} />
                {abdeckung && (absatz ? <span>Absatz {absatz}</span> : <span className="font-semibold">fehlt im Brief</span>)}
              </span>
            </>
          )
          return (
            <li key={z.anforderung}>
              {absatz ? (
                <button
                  type="button"
                  className="randnotiz w-full text-left"
                  data-zustand={zustand}
                  onMouseEnter={() => onZeigen(absatz)}
                  onMouseLeave={() => onZeigen(null)}
                  onFocus={() => onZeigen(absatz)}
                  onBlur={() => onZeigen(null)}
                  onClick={() => springeZu(absatz)}
                >
                  {inhalt}
                </button>
              ) : (
                <div className="randnotiz" data-zustand={zustand}>
                  {inhalt}
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {luecken.length > 0 && (
        <div className="randnotiz" data-zustand="offen">
          <span className="block font-medium">Deine Entscheidungen zu den Lücken</span>
          <ul className="mt-1 space-y-1 text-xs">
            {luecken.map((eintrag) => (
              <li key={eintrag.luecke}>
                {eintrag.luecke} · <span className="font-medium">{UMGANG_TEXT[eintrag.umgang] ?? eintrag.umgang}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {floskeln.length > 0 && (
        <div className="randnotiz" data-zustand="fehlt" role="status">
          <span className="block font-medium">Klingt nach einem generierten Brief</span>
          <span className="mt-1 block text-xs">Diese Stellen umschreiben: {floskeln.join(', ')}</span>
        </div>
      )}

      {zuordnung.length > 0 && (
        <p className="text-xs text-gray-600">
          Stand der letzten ganzen KI-Fassung. Nach eigenen Änderungen selbst gegenlesen.{' '}
          <button type="button" onClick={onZumPruefen} className="text-petrol underline">
            Belege oder Lücken ändern
          </button>
        </p>
      )}
    </aside>
  )
}
