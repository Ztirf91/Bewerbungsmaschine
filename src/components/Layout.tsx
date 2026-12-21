import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Befehlsleiste } from './Befehlsleiste'
import { abmelden } from '../lib/supabase'
import { useMaschine } from '../maschine/maschine'
import { MaschinenPanel } from '../maschine/MaschinenPanel'
import { MaschinenProvider } from '../maschine/MaschinenProvider'

// Nach Häufigkeit geordnet: links, was man täglich braucht, nach dem Trennstrich die Grundlage, die man einmal legt.
const taeglich = [
  { to: '/', label: 'Tracker', end: true },
  { to: '/stellensuche', label: 'Stellensuche', end: false },
  { to: '/neu', label: 'Neue Bewerbung', end: false },
  { to: '/gespraech', label: 'Bewerbungsgespräch', end: false },
]
const grundlage = [
  { to: '/coach', label: 'Karrierecoach', end: false },
  { to: '/lebenslauf', label: 'Lebenslauf', end: false },
]

function linkKlassen({ isActive }: { isActive: boolean }) {
  return [
    'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap',
    isActive ? 'bg-orange font-semibold text-[#1b1206]' : 'text-tinte/80 hover:bg-white/10 hover:text-tinte',
  ].join(' ')
}

/**
 * Die Maschine steht auf jeder Seite groß über dem Inhalt. Scrollt man sie aus dem Bild, meldet sie das nach oben:
 * Dann zeigt die Kopfleiste eine kleine Maschine. Arbeitet die KI in diesem Moment, erscheint die große zusätzlich
 * als schwebende Karte unten rechts, damit man sie arbeiten sieht.
 * Muss innerhalb des MaschinenProviders stehen, weil sie dessen Zustand liest.
 */
function MaschinenBereich({ verdeckt, onVerdeckt }: { verdeckt: boolean; onVerdeckt: (verdeckt: boolean) => void }) {
  const { arbeitet } = useMaschine()
  const bereich = useRef<HTMLElement>(null)

  useEffect(() => {
    const element = bereich.current
    if (!element) return
    // Oben 72 px abgezogen: Die klebende Kopfleiste verdeckt diesen Streifen.
    const beobachter = new IntersectionObserver(([eintrag]) => onVerdeckt(!eintrag.isIntersecting), { rootMargin: '-72px 0px 0px 0px' })
    beobachter.observe(element)
    return () => beobachter.disconnect()
  }, [onVerdeckt])

  return (
    <>
      <section ref={bereich} className="px-4 pt-4 lg:px-6" aria-label="Die Bewerbungsmaschine">
        {/* Höchstens 60 % der Bildschirmhöhe: Darunter schaut der Anfang des Inhalts noch hervor. */}
        <div className="mx-auto w-full max-w-[calc(60vh*1536/1024)]">
          <MaschinenPanel />
        </div>
      </section>
      {arbeitet && verdeckt && (
        <div className="maschine-schwebt fixed right-4 bottom-4 z-40 w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-white/15 bg-[#1b202c] p-3 shadow-lg">
          <MaschinenPanel />
        </div>
      )}
    </>
  )
}

function nachOben() {
  const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: ruhig ? 'auto' : 'smooth' })
}

/**
 * Rahmen aller Seiten nach dem Login.
 * Dunkler Grund, darauf oben die Maschine und darunter die helle Arbeitsfläche mit dem Inhalt der Seite.
 * Die Kopfleiste klebt erst ab 768 px oben fest, sonst würde sie auf dem Handy zu viel verdecken.
 */
export function Layout() {
  const pfad = useLocation().pathname
  const [sucheOffen, setSucheOffen] = useState(false)
  const [verdeckt, setVerdeckt] = useState(false)

  // Strg+K (auf dem Mac Cmd+K) öffnet die Befehlsleiste von jeder Seite aus.
  useEffect(() => {
    function taste(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSucheOffen((offen) => !offen)
      }
    }
    window.addEventListener('keydown', taste)
    return () => window.removeEventListener('keydown', taste)
  }, [])
  // Lebenslauf und einzelne Bewerbung arbeiten zweispaltig und brauchen mehr Breite.
  const lebenslaufSeite = pfad.startsWith('/lebenslauf')
  // Das Briefblatt hat echte A4-Breite. Mit den Randnotizen daneben braucht die Seite den meisten Platz.
  const briefSeite = pfad.startsWith('/bewerbung/')
  return (
    <MaschinenProvider>
      <div className="werkstatt min-h-screen">
        <header className="z-30 border-b border-white/10 bg-[#0e1118]/85 backdrop-blur-md md:sticky md:top-0">
          {/* Gleiche Spalten links und rechts: die Reiter stehen in der Seitenmitte, Abmelden bleibt rechts. */}
          <div className="mx-auto grid max-w-[1800px] grid-cols-1 items-center gap-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,1fr)] lg:px-6">
            <div className="hidden items-center gap-3 md:flex">
              <button
                type="button"
                onClick={nachOben}
                tabIndex={verdeckt ? 0 : -1}
                aria-hidden={!verdeckt}
                title="Nach oben zur Maschine"
                className={`kopf-maschine ${verdeckt ? 'kopf-maschine-da' : ''}`}
              >
                <img src="/media/maschine-frei.webp" alt="" draggable={false} />
                <span className="hidden font-titel text-lg font-bold whitespace-nowrap 2xl:inline">Die Bewerbungsmaschine</span>
                <span className="sr-only 2xl:hidden">Nach oben zur Maschine</span>
              </button>
              <button
                type="button"
                onClick={() => setSucheOffen(true)}
                className="flex shrink-0 items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-sm text-tinte/70 hover:border-white/40 hover:text-tinte"
              >
                Suchen
                <kbd className="rounded border border-white/25 px-1.5 text-xs">Strg K</kbd>
              </button>
            </div>
            {/* Auf schmalen Bildschirmen eine Zeile zum Wischen statt mehrerer umbrochener Zeilen. */}
            <nav aria-label="Bereiche der App" className="-mx-1 flex min-w-0 items-center gap-1 overflow-x-auto px-1 py-0.5">
              {taeglich.map((eintrag) => (
                <NavLink key={eintrag.to} to={eintrag.to} end={eintrag.end} className={linkKlassen}>
                  {eintrag.label}
                </NavLink>
              ))}
              <span className="mx-1.5 h-5 w-px shrink-0 bg-white/25" aria-hidden="true" />
              {grundlage.map((eintrag) => (
                <NavLink key={eintrag.to} to={eintrag.to} end={eintrag.end} className={linkKlassen}>
                  {eintrag.label}
                </NavLink>
              ))}
            </nav>
            {/* Verwaltung leise am Rand. */}
            <div className="flex items-center justify-end gap-1 text-sm">
              <NavLink
                to="/nutzung"
                className={({ isActive }) =>
                  `rounded-full px-3 py-1.5 ${isActive ? 'bg-white/15 font-medium text-tinte' : 'text-tinte/65 hover:bg-white/10 hover:text-tinte'}`
                }
              >
                Nutzung
              </NavLink>
              <button type="button" onClick={abmelden} className="rounded-full px-3 py-1.5 text-tinte/65 hover:bg-white/10 hover:text-tinte">
                Abmelden
              </button>
            </div>
          </div>
        </header>

        <MaschinenBereich verdeckt={verdeckt} onVerdeckt={setVerdeckt} />

        {/* Darunter die Felder */}
        <main className={`mx-auto px-4 pt-2 pb-10 lg:px-6 ${briefSeite ? 'max-w-7xl' : lebenslaufSeite ? 'max-w-6xl' : 'max-w-5xl'}`}>
          <div className="arbeitsflaeche rounded-2xl p-4 text-gray-900 sm:p-6">
            {/* key: Bei jedem Seitenwechsel läuft der kurze Einstieg neu (Klasse seite-ein in index.css). */}
            <div key={pfad} className="seite-ein">
              <Outlet />
            </div>
          </div>
        </main>
        <Befehlsleiste offen={sucheOffen} onSchliessen={() => setSucheOffen(false)} />
      </div>
    </MaschinenProvider>
  )
}
