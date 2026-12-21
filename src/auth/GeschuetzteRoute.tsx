import { Navigate, Outlet, useLocation } from 'react-router'
import { Konto } from '../components/Konto'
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
        <p className="py-8" role="status">Anmeldung wird geprüft …</p>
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
      <Konto>
        <div className="space-y-4">
          <h1>Zugang nicht erreichbar</h1>
          <p role="alert">Wir konnten deine Freigabe nicht prüfen. Versuche es erneut oder wende dich an den Betreiber.</p>
          <button type="button" className="hauptaktion" onClick={() => window.location.reload()}>Erneut prüfen</button>
          <button
            type="button"
            onClick={() => void abmelden()}
            className="rounded-md border border-amber-300 px-4 py-3"
          >
            Abmelden
          </button>
        </div>
      </Konto>
    )
  }

  // Admins dürfen immer rein. Alle anderen brauchen status freigegeben. Freigegeben wird per Link aus der Mail.
  if (!istAdmin && zugangStatus !== 'freigegeben') {
    return <WarteAufFreigabePage />
  }

  return <Outlet />
}
