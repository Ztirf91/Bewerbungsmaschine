import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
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

  /** Zählt die Prüfungen. Nur die jüngste darf den Zustand setzen, sonst überschreibt eine ältere Antwort die neuere. */
  const lauf = useRef(0)
  /** Für dieses Konto liegt schon ein Ergebnis vor. */
  const geprueftFuer = useRef<string | null>(null)

  /**
   * `sichtbar: false` ist die Vorgabe für Ereignisse von Supabase (Token erneuert, Fenster wieder im Blick).
   * Liegt für das Konto schon ein Ergebnis vor, läuft die Prüfung dann im Hintergrund: Die offene Seite bleibt stehen,
   * und ein Lesefehler ändert nichts. Sonst ginge bei jeder Token-Erneuerung ungespeicherte Eingabe verloren.
   */
  const pruefeZugang = useCallback(async (aktiveSession: Session | null, sichtbar = false) => {
    const nummer = ++lauf.current
    if (!aktiveSession?.user) {
      geprueftFuer.current = null
      setZugang(null)
      setZugangStatus(null)
      setIstAdmin(false)
      setZugangFehler(null)
      setZugangLaedt(false)
      return
    }

    const userId = aktiveSession.user.id
    const still = !sichtbar && geprueftFuer.current === userId
    if (!still) {
      setZugangLaedt(true)
      setZugangFehler(null)
    }
    const email = aktiveSession.user.email ?? ''
    const { zugang: stand, error } = await meldeZugangAn(userId, email)
    if (nummer !== lauf.current) return
    if (error) {
      if (still) {
        setZugangLaedt(false)
        return
      }
      geprueftFuer.current = null
      setZugang(null)
      setZugangStatus(null)
      setZugangFehler(zugangFehltHinweis(error))
      setIstAdmin(false)
      setZugangLaedt(false)
      return
    }

    const { admin, error: adminFehler } = await binIchAdmin()
    if (nummer !== lauf.current) return
    setZugang(stand)
    setZugangStatus(stand?.status ?? null)
    // Im Hintergrund gilt bei einem Lesefehler weiter, was vorher feststand.
    if (!(still && adminFehler)) setIstAdmin(admin)
    geprueftFuer.current = userId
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
        zugangNeuLaden: () => pruefeZugang(session, true),
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
