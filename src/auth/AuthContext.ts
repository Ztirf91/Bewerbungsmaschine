import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

export interface AuthState {
  session: Session | null
  /** true, solange beim Start noch geprüft wird, ob schon jemand eingeloggt ist */
  laedt: boolean
}

export const AuthContext = createContext<AuthState>({ session: null, laedt: true })

export function useAuth() {
  return useContext(AuthContext)
}
