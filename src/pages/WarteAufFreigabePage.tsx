import { Konto } from '../components/Konto'
import { useEffect, useState } from 'react'
import { abmelden } from '../lib/supabase'
import { meldeAnfrage } from '../lib/zugang'
import { useAuth } from '../auth/AuthContext'

/** Eingeloggt, aber noch nicht freigegeben – keine KI, keine Daten der App. */
export function WarteAufFreigabePage() {
  const { zugang, zugangStatus, zugangNeuLaden, zugangLaedt } = useAuth()
  const gesperrt = zugangStatus === 'gesperrt'
  /** null = Mail wird gerade angestoßen. */
  const [gemeldet, setGemeldet] = useState<boolean | null>(null)

  // Der Betreiber erfährt per Mail von der Anfrage. Die Function verschickt höchstens eine Mail am Tag je Person.
  useEffect(() => {
    if (zugangStatus !== 'angefragt') return
    let abgebrochen = false
    meldeAnfrage().then((ok) => {
      if (!abgebrochen) setGemeldet(ok)
    })
    return () => {
      abgebrochen = true
    }
  }, [zugangStatus])

  return (
    <Konto>
      <div className="space-y-4">
        <h1>
          {gesperrt ? 'Zugang gesperrt' : 'Freigabe steht aus'}
        </h1>
        <p className="text-tinte/85">
          {gesperrt
            ? 'Dein Zugang wurde gesperrt. Bei Fragen schreib der Person, die dir die Bewerbungsmaschine gegeben hat.'
            : 'Du bist angemeldet. Bevor du die App nutzen kannst, muss der Betreiber deinen Zugang freigeben.'}
        </p>
        {!gesperrt && gemeldet === true && (
          <p className="text-tinte/85">Der Betreiber wurde per E-Mail informiert. Du kannst den Stand hier erneut prüfen.</p>
        )}
        {!gesperrt && gemeldet === false && (
          <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">
            Wir konnten die Benachrichtigung nicht bestätigen. Sag ihm bitte direkt Bescheid, mit welcher Adresse du dich
            angemeldet hast.
          </p>
        )}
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
            className="hauptaktion"
          >
            {zugangLaedt ? 'Wird geprüft …' : 'Erneut prüfen'}
          </button>
        )}
        <button
          type="button"
          onClick={() => void abmelden()}
          className="w-full rounded-md border border-gray-300 px-4 py-2 hover:bg-white/10"
        >
          Abmelden
        </button>
      </div>
    </Konto>
  )
}
