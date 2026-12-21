import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { ladeBewerbungen } from '../lib/supabase'
import type { BewerbungKurz } from '../types'

interface Eintrag {
  id: string
  titel: string
  zusatz: string
  ziel: string
  gruppe: 'Seiten' | 'Bewerbungen'
}

const SEITEN: Eintrag[] = [
  { id: 's-coach', titel: 'Karrierecoach', zusatz: 'Gespräch, Ziele, Pfade', ziel: '/coach', gruppe: 'Seiten' },
  { id: 's-lebenslauf', titel: 'Lebenslauf', zusatz: 'Text, Design, Word und PDF', ziel: '/lebenslauf', gruppe: 'Seiten' },
  { id: 's-stellen', titel: 'Stellensuche', zusatz: 'Stellen zu deinen Pfaden', ziel: '/stellensuche', gruppe: 'Seiten' },
  { id: 's-neu', titel: 'Neue Bewerbung', zusatz: 'Anzeige prüfen und Anschreiben schreiben', ziel: '/neu', gruppe: 'Seiten' },
  { id: 's-tracker', titel: 'Tracker', zusatz: 'Alle Bewerbungen und was ansteht', ziel: '/', gruppe: 'Seiten' },
  { id: 's-gespraech', titel: 'Bewerbungsgespräch', zusatz: 'Vorbereiten, üben, nachbereiten', ziel: '/gespraech', gruppe: 'Seiten' },
  { id: 's-nutzung', titel: 'Nutzung', zusatz: 'KI-Aufrufe und Kosten', ziel: '/nutzung', gruppe: 'Seiten' },
]

/**
 * Befehlsleiste: Strg+K (oder der Knopf im Kopf) öffnet eine Suche über alle Seiten und Bewerbungen.
 * Pfeiltasten wählen, Enter öffnet, Esc schließt.
 */
export function Befehlsleiste({ offen, onSchliessen }: { offen: boolean; onSchliessen: () => void }) {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [wahl, setWahl] = useState(0)
  const [bewerbungen, setBewerbungen] = useState<BewerbungKurz[] | null>(null)
  const eingabe = useRef<HTMLInputElement>(null)

  // Beim ersten Öffnen die Bewerbungen holen. Danach reicht der Stand bis zum Neuladen der Seite.
  useEffect(() => {
    if (!offen) return
    eingabe.current?.focus()
    if (bewerbungen !== null) return
    let abgebrochen = false
    ladeBewerbungen().then(({ bewerbungen: geladen }) => {
      if (!abgebrochen) setBewerbungen(geladen)
    })
    return () => {
      abgebrochen = true
    }
  }, [offen, bewerbungen])

  const treffer = useMemo(() => {
    const alle: Eintrag[] = [
      ...SEITEN,
      ...(bewerbungen ?? []).map((b) => ({
        id: b.id,
        titel: b.firma,
        zusatz: `${b.stelle} · ${b.status}`,
        ziel: `/bewerbung/${b.id}`,
        gruppe: 'Bewerbungen' as const,
      })),
    ]
    const worte = text.toLowerCase().split(/\s+/).filter(Boolean)
    if (worte.length === 0) return alle.slice(0, 12)
    return alle.filter((eintrag) => worte.every((wort) => `${eintrag.titel} ${eintrag.zusatz}`.toLowerCase().includes(wort))).slice(0, 12)
  }, [text, bewerbungen])

  if (!offen) return null

  const gewaehlt = Math.min(wahl, Math.max(0, treffer.length - 1))

  function schliessen() {
    setText('')
    setWahl(0)
    onSchliessen()
  }

  function oeffne(eintrag: Eintrag | undefined) {
    if (!eintrag) return
    schliessen()
    navigate(eintrag.ziel)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-tinte/40 p-4 pt-[12vh] backdrop-blur-sm" onMouseDown={schliessen}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Suchen und springen"
        className="befehlsleiste w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-lg"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') schliessen()
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setWahl(Math.min(gewaehlt + 1, treffer.length - 1))
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault()
            setWahl(Math.max(gewaehlt - 1, 0))
          }
          if (event.key === 'Enter') {
            event.preventDefault()
            oeffne(treffer[gewaehlt])
          }
        }}
      >
        <input
          ref={eingabe}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setWahl(0)
          }}
          placeholder="Wohin? Seite, Firma oder Stelle …"
          aria-label="Suchen"
          role="combobox"
          aria-expanded="true"
          aria-controls="befehlsleiste-liste"
          aria-activedescendant={treffer[gewaehlt] ? `befehl-${treffer[gewaehlt].id}` : undefined}
          className="befehlsleiste-eingabe w-full border-0 border-b border-gray-200 px-5 py-4 text-base"
        />
        <ul id="befehlsleiste-liste" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {treffer.length === 0 && <li className="px-3 py-6 text-center text-sm text-gray-600">Nichts gefunden.</li>}
          {treffer.map((eintrag, index) => (
            <li key={eintrag.id} role="presentation">
              {(index === 0 || treffer[index - 1]!.gruppe !== eintrag.gruppe) && (
                <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-gray-500 uppercase">{eintrag.gruppe}</p>
              )}
              <button
                type="button"
                id={`befehl-${eintrag.id}`}
                role="option"
                aria-selected={index === gewaehlt}
                onMouseEnter={() => setWahl(index)}
                onClick={() => oeffne(eintrag)}
                className={`flex w-full items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm ${
                  index === gewaehlt ? 'bg-petrol-hell text-petrol-dunkel' : 'text-gray-800'
                }`}
              >
                <span className="min-w-0 truncate font-medium">{eintrag.titel}</span>
                <span className="min-w-0 shrink truncate text-xs text-gray-600">{eintrag.zusatz}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="border-t border-gray-100 px-5 py-2 text-xs text-gray-500">↑ ↓ wählen · Enter öffnen · Esc schließen</p>
      </div>
    </div>
  )
}
