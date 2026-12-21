import type { AnschreibenTeile, Passungsplan } from '../../types'
import { StaerkeMarke } from './StaerkeMarke'

const UMGANG_TEXT: Record<string, string> = {
  ueberbruecken: 'wird überbrückt',
  ansprechen: 'wird offen angesprochen',
  weglassen: 'bleibt weg',
}

interface Props {
  plan: Passungsplan | null
  teile: AnschreibenTeile | null
  onZumPruefen: () => void
}

/**
 * Neben dem Editor: jede Anforderung der Stelle und der Absatz, der sie belegt.
 * Die Zuordnung stammt von der KI aus der letzten ganzen Fassung. Wer Absätze umstellt oder löscht, prüft selbst.
 */
export function AbdeckungListe({ plan, teile, onZumPruefen }: Props) {
  const zuordnung = plan?.zuordnung ?? []
  if (zuordnung.length === 0) return null

  const abdeckung = teile?.abdeckung
  const absatzZu = (anforderung: string) => abdeckung?.find((eintrag) => eintrag.anforderung === anforderung)?.absatz
  const fehlen = abdeckung ? zuordnung.filter((z) => !absatzZu(z.anforderung)).length : 0
  const luecken = plan?.luecken_plan ?? []

  return (
    <section id="abdeckung" className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 text-sm">
      <div>
        <h2 className="text-lg font-semibold">Deckt der Brief die Stelle ab?</h2>
        {abdeckung ? (
          <p className={`mt-1 ${fehlen > 0 ? 'text-amber-900' : 'text-green-800'}`}>
            {fehlen === 0
              ? `Alle ${zuordnung.length} Anforderungen kommen vor.`
              : `${zuordnung.length - fehlen} von ${zuordnung.length} Anforderungen kommen vor.`}
          </p>
        ) : (
          <p className="mt-1 text-gray-600">
            Für diese Fassung gibt es noch keine Zuordnung zu den Absätzen. Sie erscheint, sobald das Anschreiben neu
            geschrieben wurde.
          </p>
        )}
      </div>

      <ul className="space-y-2.5">
        {zuordnung.map((z) => {
          const absatz = absatzZu(z.anforderung)
          return (
            <li key={z.anforderung} className="flex items-start gap-2">
              {abdeckung && (
                <span
                  className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    absatz ? 'bg-green-600 text-white' : 'bg-amber-200 text-amber-950'
                  }`}
                  aria-hidden="true"
                >
                  {absatz ? '✓' : '!'}
                </span>
              )}
              <div className="min-w-0">
                <p className="font-medium">{z.anforderung}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-600">
                  <StaerkeMarke staerke={z.staerke} />
                  {abdeckung && (absatz ? <span>Absatz {absatz}</span> : <span className="font-medium text-amber-900">fehlt im Brief</span>)}
                </p>
              </div>
            </li>
          )
        })}
      </ul>

      {luecken.length > 0 && (
        <div className="border-t border-gray-100 pt-3">
          <h3 className="mb-1 text-xs font-semibold tracking-wide text-gray-500 uppercase">Deine Entscheidungen zu den Lücken</h3>
          <ul className="space-y-1.5">
            {luecken.map((eintrag) => (
              <li key={eintrag.luecke}>
                {eintrag.luecke} <span className="text-gray-600">· {UMGANG_TEXT[eintrag.umgang] ?? eintrag.umgang}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs text-gray-500">
        Stand der letzten ganzen KI-Fassung. Nach eigenen Änderungen an Absätzen bitte selbst gegenlesen.{' '}
        <button type="button" onClick={onZumPruefen} className="text-petrol underline">
          Belege oder Lücken ändern
        </button>
      </p>
    </section>
  )
}
