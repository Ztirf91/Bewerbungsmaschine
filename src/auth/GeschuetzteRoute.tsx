import { Navigate, Outlet, useLocation } from 'react-router'
import { Ladehinweis } from '../components/Ladehinweis'
import { StartPage } from '../pages/StartPage'
import { WarteAufFreigabePage } from '../pages/WarteAufFreigabePage'
import { abmelden } from '../lib/supabase'
import { useAuth } from './AuthContext'

/** Nur eingeloggt und freigegeben (oder Admin). Sonst Login bzw. Wartezimmer. */
export function GeschuetzteRoute() {
  const { session, laedt, zugangLaedt, zugangStatus, istAdmin, zugangFehler } = useAuth()
  const pfad = useLocation().pathname

  if (laedt || (session && zugangLaedt)) {
    return (
      <div className="min-h-screen werkstatt px-6">
        <Ladehinweis text="Anmeldung wird geprüft …" />
      </div>
    )
  }

  if (!session) {
    const hash = window.location.hash
    // Wer ohne Anmeldung die Hauptadresse öffnet, sieht die öffentliche Startseite. Jede andere Adresse führt zum Login.
    if (pfad === '/' && !hash.includes('error')) return <StartPage />
    const ziel = hash.includes('error') ? `/login${hash}` : '/login'
    return <Navigate to={ziel} replace />
  }

  if (zugangFehler) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center werkstatt px-4">
        <div className="w-full max-w-md space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
          <h1 className="font-titel text-xl font-bold">Zugang noch nicht eingerichtet</h1>
          <p className="text-sm">{zugangFehler}</p>
          <p className="text-sm">
            Danach dich als Admin eintragen und freigeben (siehe Kommentar in der Migrationsdatei).
          </p>
          <button
            type="button"
            onClick={() => void abmelden()}
            className="rounded-md border border-amber-300 bg-white px-3 py-2 text-sm"
          >
            Abmelden
          </button>
        </div>
      </div>
    )
  }

  // Admins dürfen immer rein. Alle anderen brauchen status freigegeben. Freigegeben wird per Link aus der Mail.
  if (!istAdmin && zugangStatus !== 'freigegeben') {
    return <WarteAufFreigabePage />
  }

  return <Outlet />
}
