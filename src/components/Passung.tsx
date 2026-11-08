import type { Passungsplan } from '../types'

// Einschätzung „Bin ich ein aussichtsreicher Kandidat?“ – aus der Analyse, die n8n beim Erstellen macht.
// Kein zusätzlicher KI-Aufruf: Es werden nur Passung, Belege und Lücken verständlich aufbereitet.

const STUFE: Record<string, { urteil: string; satz: string; farbe: string; punkt: string }> = {
  hoch: {
    urteil: 'Aussichtsreich',
    satz: 'Dein Profil deckt die wichtigsten Anforderungen ab. Eine Bewerbung lohnt sich.',
    farbe: 'border-green-300 bg-green-50 text-green-900',
    punkt: 'bg-green-500',
  },
  mittel: {
    urteil: 'Machbar',
    satz: 'Vieles passt, einiges musst du überzeugend überbrücken. Das Anschreiben entscheidet.',
    farbe: 'border-amber-300 bg-amber-50 text-amber-900',
    punkt: 'bg-amber-500',
  },
  gering: {
    urteil: 'Eher schwierig',
    satz: 'Wichtige Anforderungen sind nicht belegt. Überleg, ob sich der Aufwand lohnt – oder bewirb dich bewusst als Quereinstieg.',
    farbe: 'border-red-300 bg-red-50 text-red-900',
    punkt: 'bg-red-500',
  },
}

/** Kleines Kennzeichen für Listen (Tracker). */
export function PassungsKennzeichen({ passung }: { passung?: string | null }) {
  const stufe = passung ? STUFE[passung] : undefined
  if (!stufe) return <span className="text-gray-400">–</span>
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap" title={`Passung ${passung}: ${stufe.urteil}`}>
      <span className={`h-2.5 w-2.5 rounded-full ${stufe.punkt}`} aria-hidden="true" />
      {stufe.urteil}
    </span>
  )
}

/** Großer Kasten oben auf der Bewerbungsseite. */
export function PassungsEinschaetzung({ plan }: { plan: Passungsplan | null }) {
  const stufe = plan?.passung ? STUFE[plan.passung] : undefined
  if (!plan || !stufe) return null

  const belege = plan.zuordnung ?? []
  const direkt = belege.filter((z) => z.staerke === 'direkt').length
  const uebertragbar = belege.filter((z) => z.staerke === 'übertragbar' || z.staerke === 'uebertragbar').length
  const luecken = plan.luecken ?? []

  return (
    <section className={`rounded-lg border-2 p-4 ${stufe.farbe}`} aria-labelledby="passung-titel">
      <p id="passung-titel" className="text-sm font-medium opacity-80">
        Bin ich ein aussichtsreicher Kandidat?
      </p>
      <p className="mt-1 flex items-center gap-2 text-2xl font-semibold">
        <span className={`h-3.5 w-3.5 rounded-full ${stufe.punkt}`} aria-hidden="true" />
        {stufe.urteil}
      </p>
      <p className="mt-1">{stufe.satz}</p>

      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        {belege.length > 0 && (
          <li>
            <strong>{direkt}</strong> von {belege.length} Kernanforderungen direkt belegt
            {uebertragbar > 0 && `, ${uebertragbar} mit übertragbarer Erfahrung`}
          </li>
        )}
        <li>
          <strong>{luecken.length}</strong> {luecken.length === 1 ? 'Lücke' : 'Lücken'}
          {luecken.length > 0 && `: ${luecken.slice(0, 3).join(' · ')}${luecken.length > 3 ? ' …' : ''}`}
        </li>
      </ul>

      {plan.kernbotschaft && <p className="mt-3 text-sm italic">„{plan.kernbotschaft}“</p>}
      <p className="mt-2 text-xs opacity-70">Einschätzung der KI aus Anzeige und Lebenslauf – keine Garantie, aber ein guter Anhaltspunkt.</p>
    </section>
  )
}
