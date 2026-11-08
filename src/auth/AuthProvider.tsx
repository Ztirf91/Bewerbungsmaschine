import type { Session } from '@supabase/supabase-js'
import { useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { AuthContext } from './AuthContext'

// Hält die Login-Sitzung an einer Stelle und stellt sie allen Seiten bereit.
// Supabase meldet jede Änderung (Login, Logout, Token-Erneuerung) über onAuthStateChange.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [laedt, setLaedt] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLaedt(false)
    })

    const { data } = supabase.auth.onAuthStateChange((_event, neueSession) => {
      setSession(neueSession)
      setLaedt(false)
    })

    return () => data.subscription.unsubscribe()
  }, [])

  return <AuthContext.Provider value={{ session, laedt }}>{children}</AuthContext.Provider>
}
