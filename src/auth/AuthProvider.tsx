import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { binIchAdmin, meldeZugangAn, type Zugang, type ZugangStatus } from '../lib/zugang'
import { supabase } from '../lib/supabase'
import { AuthContext } from './AuthContext'

function zugangFehltHinweis(error: { code?: string; message?: string } | null): string | null {
  if (!error) return null
  const text = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase()
  if (text.includes('zugang') || text.includes('app_admins') || error.code === 'PGRST205' || error.code === '42P01') {
    return 'Die Zugangstabelle fehlt noch. Bitte die Migration 20261218_zugang.sql im Supabase-SQL-Editor ausführen.'
  }
  return error.message || 'Zugang konnte nicht geprüft werden.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [laedt, setLaedt] = useState(true)
  const [zugang, setZugang] = useState<Zugang | null>(null)
  const [zugangStatus, setZugangStatus] = useState<ZugangStatus | null>(null)
  const [istAdmin, setIstAdmin] = useState(false)
  const [zugangLaedt, setZugangLaedt] = useState(false)
  const [zugangFehler, setZugangFehler] = useState<string | null>(null)

  const pruefeZugang = useCallback(async (aktiveSession: Session | null) => {
    if (!aktiveSession?.user) {
      setZugang(null)
      setZugangStatus(null)
      setIstAdmin(false)
      setZugangFehler(null)
      setZugangLaedt(false)
      return
    }

    setZugangLaedt(true)
    setZugangFehler(null)
    const email = aktiveSession.user.email ?? ''
    const { zugang: stand, error } = await meldeZugangAn(aktiveSession.user.id, email)
    if (error) {
      setZugang(null)
      setZugangStatus(null)
      setZugangFehler(zugangFehltHinweis(error))
      setIstAdmin(false)
      setZugangLaedt(false)
      return
    }
    setZugang(stand)
    setZugangStatus(stand?.status ?? null)

    const { admin } = await binIchAdmin()
    setIstAdmin(admin)
    setZugangLaedt(false)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLaedt(false)
      void pruefeZugang(data.session)
    })

    const { data } = supabase.auth.onAuthStateChange((_event, neueSession) => {
      setSession(neueSession)
      setLaedt(false)
      void pruefeZugang(neueSession)
    })

    return () => data.subscription.unsubscribe()
  }, [pruefeZugang])

  return (
    <AuthContext.Provider
      value={{
        session,
        laedt,
        zugang,
        zugangStatus,
        istAdmin,
        zugangLaedt,
        zugangFehler,
        zugangNeuLaden: () => pruefeZugang(session),
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
