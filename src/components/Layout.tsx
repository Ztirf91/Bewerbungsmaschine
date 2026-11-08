import { NavLink, Outlet } from 'react-router'
import { abmelden } from '../lib/supabase'
import { MaschinenPanel } from '../maschine/MaschinenPanel'
import { MaschinenProvider } from '../maschine/MaschinenProvider'

const navigation = [
  { to: '/', label: 'Tracker', end: true },
  { to: '/neu', label: 'Neue Bewerbung', end: false },
  { to: '/profil', label: 'Profil', end: false },
]

function linkKlassen({ isActive }: { isActive: boolean }) {
  return [
    'rounded-md px-3 py-2 text-sm font-medium',
    isActive ? 'bg-orange text-tinte' : 'text-creme/85 hover:bg-white/10',
  ].join(' ')
}

/**
 * Rahmen aller Seiten nach dem Login.
 * Schwarzer Hintergrund, damit man nur die Maschine sieht.
 * Übereinander: oben groß die Maschine, darunter die Felder für die Eingaben.
 * Die bedienbaren Maschinenteile gibt es nur auf großen Bildschirmen (auf dem Handy zu klein).
 */
export function Layout() {
  return (
    <MaschinenProvider>
      <div className="min-h-screen bg-black text-creme">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-black/90 backdrop-blur">
          <div className="mx-auto flex max-w-[1800px] flex-wrap items-center gap-2 px-4 py-3 lg:px-6">
            <span className="mr-4 font-semibold text-creme">Bewerbungsmaschine</span>
            <nav className="flex flex-wrap gap-1">
              {navigation.map((eintrag) => (
                <NavLink key={eintrag.to} to={eintrag.to} end={eintrag.end} className={linkKlassen}>
                  {eintrag.label}
                </NavLink>
              ))}
            </nav>
            <button
              type="button"
              onClick={abmelden}
              className="ml-auto rounded-md px-3 py-2 text-sm text-creme/70 hover:bg-white/10"
            >
              Abmelden
            </button>
          </div>
        </header>

        {/* Oben die Maschine – so groß, wie die Bildschirmhöhe es erlaubt (höchstens 70 % davon). */}
        <section className="px-4 pt-4 lg:px-6" aria-label="Die Bewerbungsmaschine">
          <div className="mx-auto w-full max-w-[calc(70vh*16/9)]">
            <MaschinenPanel />
          </div>
        </section>

        {/* Darunter die Felder */}
        <main className="mx-auto max-w-5xl px-4 pt-2 pb-10 lg:px-6">
          <div className="rounded-2xl bg-creme/95 p-4 text-gray-900 shadow-2xl sm:p-6">
            <Outlet />
          </div>
        </main>
      </div>
    </MaschinenProvider>
  )
}
