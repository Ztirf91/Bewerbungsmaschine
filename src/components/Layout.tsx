import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { abmelden } from '../lib/supabase'
import { MaschinenPanel } from '../maschine/MaschinenPanel'
import { MaschinenProvider } from '../maschine/MaschinenProvider'

const navigation = [
  { to: '/coach', label: 'Karrierecoach', end: false },
  { to: '/lebenslauf', label: 'Lebenslauf', end: false },
  { to: '/stellensuche', label: 'Stellensuche', end: false },
  { to: '/gespraech', label: 'Bewerbungsgespräch-Vorbereitung', end: false },
  { to: '/neu', label: 'Neue Bewerbung', end: false },
  { to: '/', label: 'Tracker', end: true },
]

function linkKlassen({ isActive }: { isActive: boolean }) {
  return [
    'rounded-md px-3 py-2 text-sm font-medium',
    isActive ? 'bg-petrol text-white' : 'text-tinte/80 hover:bg-petrol/10',
  ].join(' ')
}

/**
 * Rahmen aller Seiten nach dem Login.
 * Heller Papier-Hintergrund in genau der Farbe des Maschinenbilds, damit das Bild ohne Kante in der Seite steht.
 * Übereinander: Name und Slogan, darunter groß die Maschine, darunter die Felder für die Eingaben.
 * Auf dem Handy bricht die Navigation in mehrere Zeilen um; deshalb klebt der Kopf erst ab 768 px oben fest,
 * sonst würde er dort ein Drittel des Bildschirms dauerhaft verdecken.
 */
export function Layout() {
  const { istAdmin } = useAuth()
  const menue = istAdmin
    ? [...navigation, { to: '/freigaben', label: 'Freigaben', end: false }]
    : navigation

  return (
    <MaschinenProvider>
      <div className="min-h-screen bg-papier text-tinte">
        <header className="z-30 border-b border-petrol/15 bg-papier/90 backdrop-blur md:sticky md:top-0">
          {/* Gleiche Spalten links und rechts: die Reiter stehen in der Seitenmitte, Abmelden bleibt rechts. */}
          <div className="mx-auto grid max-w-[1800px] grid-cols-1 items-center gap-2 px-4 py-3 md:grid-cols-[7rem_minmax(0,1fr)_7rem] lg:px-6">
            <span className="hidden md:block" aria-hidden="true" />
            <nav className="flex flex-wrap justify-center gap-1">
              {menue.map((eintrag) => (
                <NavLink key={eintrag.to} to={eintrag.to} end={eintrag.end} className={linkKlassen}>
                  {eintrag.label}
                </NavLink>
              ))}
            </nav>
            <button
              type="button"
              onClick={abmelden}
              className="justify-self-end rounded-md px-3 py-2 text-sm text-tinte/70 hover:bg-petrol/10"
            >
              Abmelden
            </button>
          </div>
        </header>

        {/* Oben die Maschine – so groß, wie die Bildschirmhöhe es erlaubt (höchstens 62 % davon). */}
        <section className="px-4 pt-4 lg:px-6" aria-label="Die Bewerbungsmaschine">
          <div className="mx-auto w-full max-w-[calc(62vh*1536/1024)]">
            <div className="mb-3 text-center">
              <p className="font-titel text-3xl font-bold text-petrol-dunkel sm:text-4xl">Die Bewerbungsmaschine</p>
              <p className="mt-1 font-titel text-lg text-tinte/70 italic">Weniger verbiegen. Besser passen.</p>
            </div>
            <MaschinenPanel />
          </div>
        </section>

        {/* Darunter die Felder */}
        <main className="mx-auto max-w-5xl px-4 pt-2 pb-10 lg:px-6">
          <div className="rounded-2xl border border-petrol/10 bg-white/80 p-4 text-gray-900 shadow-lg shadow-petrol/5 sm:p-6">
            <Outlet />
          </div>
        </main>
      </div>
    </MaschinenProvider>
  )
}
