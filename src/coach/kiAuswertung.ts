import { useNavigate } from 'react-router'
import { abmelden } from '../lib/supabase'
import type { CoachErgebnis } from './aufruf'

export type Ausgewertet<T> = { daten: T; fehler: null } | { daten: null; fehler: string }

/**
 * Macht aus einer KI-Antwort entweder die Daten oder einen fertigen Fehlertext.
 * Ist die Anmeldung abgelaufen, geht es zur Login-Seite.
 */
export function useKiAuswertung() {
  const navigate = useNavigate()
  return function werteAus<T>(ergebnis: CoachErgebnis<T>): Ausgewertet<T> {
    switch (ergebnis.art) {
      case 'ok':
        return { daten: ergebnis.daten, fehler: null }
      case 'nicht_angemeldet':
        void abmelden().then(() => navigate('/login', { replace: true }))
        return { daten: null, fehler: 'Die Anmeldung ist abgelaufen. Bitte neu anmelden.' }
      case 'eingabe':
        return { daten: null, fehler: ergebnis.meldung }
      case 'fehler':
        return { daten: null, fehler: `${ergebnis.titel} ${ergebnis.ursache} ${ergebnis.tipp}` }
    }
  }
}
