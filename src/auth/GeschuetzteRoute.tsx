import { Navigate, Outlet } from 'react-router'
import { useAuth } from './AuthContext'

// Lässt nur eingeloggte Nutzer durch. Alle anderen landen auf /login.
export function GeschuetzteRoute() {
  const { session, laedt } = useAuth()

  if (laedt) {
    return <p className="p-6 text-gray-500">Wird geladen …</p>
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
