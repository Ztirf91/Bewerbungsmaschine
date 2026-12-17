import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { MaschinenBild } from '../maschine/MaschinenBild'
import { sendeMagicLink } from '../lib/supabase'

type Zustand = 'eingabe' | 'sendet' | 'gesendet' | 'fehler' | 'zu_viele'

function linkIstAbgelaufen(): boolean {
  const hash = window.location.hash
  return hash.includes('otp_expired') || hash.includes('access_denied')
}

export function LoginPage() {
  const { session, laedt } = useAuth()
  const [email, setEmail] = useState('')
  const [zustand, setZustand] = useState<Zustand>('eingabe')
  const [linkAlt] = useState(linkIstAbgelaufen)

  useEffect(() => {
    if (!linkAlt) return
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }, [linkAlt])

  // Wer schon eingeloggt ist (z. B. direkt nach dem Klick auf den Link), geht zum Tracker.
  if (!laedt && session) {
    return <Navigate to="/" replace />
  }

  async function absenden(event: FormEvent) {
    event.preventDefault()
    setZustand('sendet')
    const { error } = await sendeMagicLink(email.trim())
    if (!error) setZustand('gesendet')
    // 429: Supabase verschickt mit dem eingebauten Mailversand nur wenige Mails pro Stunde.
    else if (error.status === 429) setZustand('zu_viele')
    else setZustand('fehler')
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-papier px-4 py-8 text-tinte">
      <div className="text-center">
        <h1 className="font-titel text-3xl font-bold text-petrol-dunkel sm:text-4xl">Die Bewerbungsmaschine</h1>
        <p className="mt-1 font-titel text-lg text-tinte/70 italic">Weniger verbiegen. Besser passen.</p>
      </div>
      {/* Login: die Maschine ruhig leuchtend, ohne Bewegung in Rohren und Scanner (CLAUDE.md Abschnitt 11) */}
      <div className="w-full max-w-2xl">
        <MaschinenBild />
      </div>
      <div className="w-full max-w-sm rounded-2xl border border-petrol/10 bg-white p-6 text-gray-900 shadow-lg shadow-petrol/5">
        <h2 className="mb-1 text-xl font-semibold text-petrol">Anmelden</h2>
        <p className="mb-6 text-sm text-gray-600">
          Melde dich mit deiner E-Mail-Adresse an. Du bekommst einen Link. Nach dem ersten Login wartet der Zugang auf
          Freigabe durch den Betreiber.
        </p>
        {linkAlt && zustand === 'eingabe' && (
          <p role="alert" className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-950">
            Dieser Anmeldelink ist abgelaufen oder wurde schon benutzt. Fordere hier einen neuen an. Danach öffnet
            sich die Bewerbungsmaschine. Der Coach ist dort nur ein Menüpunkt.
          </p>
        )}

        {zustand === 'gesendet' ? (
          <p className="rounded-md bg-green-50 p-3 text-sm text-green-800">
            Link verschickt. Schau in dein Postfach und klicke auf den Link.
          </p>
        ) : (
          <form onSubmit={absenden} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-medium">E-Mail-Adresse</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 focus:border-petrol focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={zustand === 'sendet'}
              className="w-full rounded-md bg-petrol px-4 py-2 font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
            >
              {zustand === 'sendet' ? 'Wird gesendet …' : 'Login-Link anfordern'}
            </button>
            {zustand === 'fehler' && (
              <p className="text-sm text-red-700">
                Der Link konnte nicht verschickt werden. Bitte prüfe die Adresse oder versuche es in einer
                Minute noch einmal.
              </p>
            )}
            {zustand === 'zu_viele' && (
              <p className="text-sm text-red-700">
                Es wurden gerade zu viele Login-Links verschickt. Bitte versuche es in etwa einer Stunde noch einmal.
                Ein Link, den du schon bekommen hast, funktioniert vielleicht noch.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  )
}
