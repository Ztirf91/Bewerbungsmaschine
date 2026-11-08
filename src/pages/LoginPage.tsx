import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { MaschinenBuehne } from '../components/MaschinenBuehne'
import { sendeMagicLink } from '../lib/supabase'

type Zustand = 'eingabe' | 'sendet' | 'gesendet' | 'fehler' | 'zu_viele'

export function LoginPage() {
  const { session, laedt } = useAuth()
  const [email, setEmail] = useState('')
  const [zustand, setZustand] = useState<Zustand>('eingabe')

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
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-black px-4 py-8">
      {/* Login: nur das Standbild, kein Video (CLAUDE.md Abschnitt 11) */}
      <div className="w-full max-w-3xl">
        <MaschinenBuehne laeuft={false} />
      </div>
      <div className="w-full max-w-sm rounded-2xl bg-creme/95 p-6 text-gray-900 shadow-2xl">
        <h1 className="mb-1 text-xl font-semibold text-petrol">Bewerbungsmaschine</h1>
        <p className="mb-6 text-sm text-gray-600">
          Melde dich mit deiner E-Mail-Adresse an. Du bekommst einen Link zum Einloggen.
        </p>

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
