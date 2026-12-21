import { findeFloskeln, zaehleWoerter } from '../../lib/anschreiben'
import type { Bewerbung } from '../../types'

interface Punkt {
  ok: boolean
  text: string
  /** Was zu tun ist, wenn der Punkt nicht stimmt. */
  tun?: string
}

function pruefe(bewerbung: Bewerbung): Punkt[] {
  const teile = bewerbung.anschreiben_json
  if (!teile?.haupttext?.trim()) {
    return [{ ok: false, text: 'Es gibt noch kein Anschreiben.', tun: 'Im Schritt „Prüfen“ schreiben lassen.' }]
  }
  const woerter = zaehleWoerter(teile.haupttext)
  const floskeln = findeFloskeln(teile)
  const ansprechperson = String(bewerbung.eckdaten?.ansprechperson ?? '').trim()
  const allgemeineAnrede = /damen und herren/i.test(teile.anrede)
  const fehlen = (teile.abdeckung ?? []).filter((eintrag) => !eintrag.absatz).length
  const platzhalter = bewerbung.firma === 'Unbekannte Firma' || bewerbung.stelle === 'Stelle'

  const punkte: Punkt[] = [
    {
      ok: woerter >= 150 && woerter <= 320,
      text: `Länge: ${woerter} Wörter im Haupttext`,
      tun: woerter < 150 ? 'Recht kurz. Ein Beleg mehr schadet nicht.' : 'Recht lang. Üblich sind 180 bis 300 Wörter.',
    },
    {
      ok: floskeln.length === 0,
      text: floskeln.length === 0 ? 'Keine Floskeln gefunden' : `${floskeln.length} Floskel-Treffer: ${floskeln.slice(0, 4).join(', ')}`,
      tun: 'Im Schritt „Schreiben“ die markierten Stellen ersetzen.',
    },
    {
      ok: !(ansprechperson && allgemeineAnrede),
      text: allgemeineAnrede
        ? ansprechperson
          ? `Anrede ist allgemein, obwohl die Anzeige ${ansprechperson} nennt`
          : 'Anrede allgemein („Sehr geehrte Damen und Herren“). In der Anzeige steht kein Name.'
        : `Anrede: ${teile.anrede}`,
      tun: 'Die Anrede im Schritt „Schreiben“ auf die Person ändern.',
    },
    {
      ok: !platzhalter,
      text: platzhalter ? 'Firma oder Stelle wurden nicht erkannt' : `Firma und Stelle: ${bewerbung.firma}, ${bewerbung.stelle}`,
      tun: 'Betreff und Text prüfen: Steht dort der richtige Name?',
    },
  ]
  if (teile.abdeckung) {
    punkte.push({
      ok: fehlen === 0,
      text: fehlen === 0 ? 'Alle Kernanforderungen kommen im Brief vor' : `${fehlen} Kernanforderung${fehlen === 1 ? '' : 'en'} fehl${fehlen === 1 ? 't' : 'en'} im Brief`,
      tun: 'Im Schritt „Schreiben“ steht rechts, welche. Das kann gewollt sein.',
    })
  }
  punkte.push({
    ok: Boolean(bewerbung.lebenslauf_json),
    text: bewerbung.lebenslauf_json ? 'Lebenslauf für diese Stelle ist angepasst' : 'Lebenslauf ist noch nicht auf diese Stelle angepasst',
    tun: 'Unten unter „Lebenslauf zu dieser Stelle“. Freiwillig, hilft aber.',
  })
  return punkte
}

/** Letzter Blick vor dem Abschicken. Rechnet nur, ruft keine KI auf. */
export function Schlusspruefung({ bewerbung }: { bewerbung: Bewerbung }) {
  const punkte = pruefe(bewerbung)
  const offen = punkte.filter((punkt) => !punkt.ok).length
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="text-lg font-semibold">Schlussprüfung</h2>
      <p className={`mt-1 text-sm ${offen === 0 ? 'text-green-800' : 'text-gray-600'}`}>
        {offen === 0 ? 'Alles in Ordnung.' : `${offen} ${offen === 1 ? 'Punkt' : 'Punkte'} zum Anschauen. Keiner davon sperrt das Abschicken.`}
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {punkte.map((punkt) => (
          <li key={punkt.text} className="flex items-start gap-2">
            <span
              className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                punkt.ok ? 'bg-green-600 text-white' : 'bg-amber-200 text-amber-950'
              }`}
              aria-hidden="true"
            >
              {punkt.ok ? '✓' : '!'}
            </span>
            <span>
              <span className="sr-only">{punkt.ok ? 'In Ordnung: ' : 'Prüfen: '}</span>
              {punkt.text}
              {!punkt.ok && punkt.tun && <span className="block text-gray-600">{punkt.tun}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
