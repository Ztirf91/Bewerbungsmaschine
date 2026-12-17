import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { Zugang, ZugangStatus } from '../lib/zugang'

export interface AuthState {
  session: Session | null
  /** true, solange beim Start noch geprüft wird, ob schon jemand eingeloggt ist */
  laedt: boolean
  /** null = noch nicht geladen oder Tabelle fehlt; sonst der Status aus zugang */
  zugangStatus: ZugangStatus | null
  zugang: Zugang | null
  /** true, wenn die Person in app_admins steht */
  istAdmin: boolean
  /** true, solange Zugang/Admin noch geprüft werden */
  zugangLaedt: boolean
  /** Migration fehlt oder Lesefehler – dann nicht hart sperren, sondern Hinweis */
  zugangFehler: string | null
  /** Erneut Status laden (nach Freigabe oder Migration) */
  zugangNeuLaden: () => Promise<void>
}

export const AuthContext = createContext<AuthState>({
  session: null,
  laedt: true,
  zugangStatus: null,
  zugang: null,
  istAdmin: false,
  zugangLaedt: false,
  zugangFehler: null,
  zugangNeuLaden: async () => {},
})

export function useAuth() {
  return useContext(AuthContext)
}
