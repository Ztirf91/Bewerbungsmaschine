import { Dialog } from './Dialog'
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
export function Befehlsleiste({ onSchliessen }: { onSchliessen: () => void }) {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [wahl, setWahl] = useState(0)
  const [bewerbungen, setBewerbungen] = useState<BewerbungKurz[] | null>(null)
  const eingabe = useRef<HTMLInputElement>(null)

  const [fehler, setFehler] = useState(false)
  useEffect(() => {
    eingabe.current?.focus()
    let abgebrochen = false
    ladeBewerbungen().then(({ bewerbungen: geladen, error }) => {
      if (!abgebrochen) {
        setFehler(Boolean(error))
        setBewerbungen(geladen ?? [])
      }
    })
    return () => { abgebrochen = true }
  }, [])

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

  const gewaehlt = Math.min(wahl, Math.max(0, treffer.length - 1))

  useEffect(() => {
    const id = treffer[gewaehlt]?.id
    if (id) document.getElementById('befehl-' + id)?.scrollIntoView({ block: 'nearest' })
  }, [gewaehlt, treffer])

  function oeffne(eintrag: Eintrag | undefined) {
    if (!eintrag) return
    onSchliessen()
    navigate(eintrag.ziel)
  }

  return (
    <Dialog titel="Suchen" schliessen={onSchliessen}>
        <input
          ref={eingabe}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setWahl(Math.min(gewaehlt + 1, Math.max(0, treffer.length - 1)))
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
        {fehler && <p role="alert" className="p-3 text-red-800">Bewerbungen konnten nicht geladen werden. Du kannst weiterhin Seiten suchen.</p>}
        {!bewerbungen && <p role="status" className="p-3">Bewerbungen werden geladen …</p>}
        {bewerbungen && !treffer.length && <p role="status" className="p-4">Keine Treffer. Versuche einen kürzeren Suchbegriff.</p>}
        <ul aria-label="Treffer" id="befehlsleiste-liste" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {treffer.map((eintrag, index) => (
            <li key={eintrag.id} role="presentation">
              {(index === 0 || treffer[index - 1]!.gruppe !== eintrag.gruppe) && (
                <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-gray-500 uppercase">{eintrag.gruppe}</p>
              )}
              <button
                type="button"
                id={`befehl-${eintrag.id}`}
                tabIndex={-1}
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
    </Dialog>
  )
}
