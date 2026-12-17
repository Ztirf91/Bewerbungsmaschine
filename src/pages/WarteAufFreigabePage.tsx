import { abmelden } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'

/** Eingeloggt, aber noch nicht freigegeben – keine KI, keine Daten der App. */
export function WarteAufFreigabePage() {
  const { zugang, zugangStatus, zugangNeuLaden, zugangLaedt } = useAuth()
  const gesperrt = zugangStatus === 'gesperrt'

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-papier px-4 py-12 text-tinte">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-petrol/10 bg-white p-6 shadow-lg shadow-petrol/5">
        <h1 className="font-titel text-2xl font-bold text-petrol-dunkel">
          {gesperrt ? 'Zugang gesperrt' : 'Warte auf Freigabe'}
        </h1>
        <p className="text-sm text-gray-700">
          {gesperrt
            ? 'Dein Zugang wurde gesperrt. Bei Fragen schreib der Person, die dir die Bewerbungsmaschine gegeben hat.'
            : 'Du bist angemeldet. Bevor du die App nutzen kannst, muss der Betreiber deinen Zugang freigeben – die KI-Aufrufe kosten Geld.'}
        </p>
        {zugang?.email && (
          <p className="rounded-md bg-petrol-hell px-3 py-2 text-sm text-gray-800">
            Angemeldet als <span className="font-medium">{zugang.email}</span>
          </p>
        )}
        {!gesperrt && (
          <button
            type="button"
            onClick={() => void zugangNeuLaden()}
            disabled={zugangLaedt}
            className="w-full rounded-md bg-petrol px-4 py-2 font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
          >
            {zugangLaedt ? 'Wird geprüft …' : 'Erneut prüfen'}
          </button>
        )}
        <button
          type="button"
          onClick={() => void abmelden()}
          className="w-full rounded-md border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50"
        >
          Abmelden
        </button>
      </div>
    </div>
  )
}
