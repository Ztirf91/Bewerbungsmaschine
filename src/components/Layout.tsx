import { NavLink, Outlet } from 'react-router'
import { abmelden } from '../lib/supabase'

const navigation = [
  { to: '/', label: 'Tracker', end: true },
  { to: '/neu', label: 'Neue Bewerbung', end: false },
  { to: '/profil', label: 'Profil', end: false },
]

function linkKlassen({ isActive }: { isActive: boolean }) {
  return [
    'rounded-md px-3 py-2 text-sm font-medium',
    isActive ? 'bg-blue-900 text-white' : 'text-gray-700 hover:bg-gray-100',
  ].join(' ')
}

export function Layout() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-3">
          <span className="mr-4 font-semibold text-blue-900">Bewerbungsmaschine</span>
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
            className="ml-auto rounded-md px-3 py-2 text-sm text-gray-600 hover:bg-gray-100"
          >
            Abmelden
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
