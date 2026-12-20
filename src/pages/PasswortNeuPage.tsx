import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { setzePasswort } from '../lib/supabase'

const MINDESTLAENGE = 8

/** Ziel des Links aus der Mail „Passwort festlegen“. Danach gilt das neue Passwort. */
export function PasswortNeuPage() {
  const { session, laedt } = useAuth()
  const [passwort, setPasswort] = useState('')
  const [wiederholung, setWiederholung] = useState('')
  const [fehler, setFehler] = useState<string | null>(null)
  const [fertig, setFertig] = useState(false)
  const [sendet, setSendet] = useState(false)

  if (!laedt && !session) {
    return <Navigate to="/login" replace />
  }

  async function absenden(event: FormEvent) {
    event.preventDefault()
    if (passwort.length < MINDESTLAENGE) {
      setFehler(`Das Passwort braucht mindestens ${MINDESTLAENGE} Zeichen.`)
      return
    }
    if (passwort !== wiederholung) {
      setFehler('Die beiden Passwörter sind nicht gleich.')
      return
    }
    setSendet(true)
    setFehler(null)
    const { error } = await setzePasswort(passwort)
    setSendet(false)
    if (error) {
      setFehler('Das Passwort konnte nicht gespeichert werden. Fordere bitte einen neuen Link an.')
      return
    }
    setFertig(true)
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-papier px-4 py-12 text-tinte">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-petrol/10 bg-white p-6 shadow-lg shadow-petrol/5">
        <h1 className="font-titel text-2xl font-bold text-petrol-dunkel">Neues Passwort</h1>
        {fertig ? (
          <>
            <p className="text-sm text-gray-700">Passwort gespeichert. Du kannst dich damit künftig anmelden.</p>
            <Link to="/" className="block rounded-md bg-petrol px-4 py-2 text-center font-medium text-white hover:bg-petrol-dunkel">
              Weiter
            </Link>
          </>
        ) : (
          <form onSubmit={(e) => void absenden(e)} className="space-y-4">
            <p className="text-sm text-gray-600">Wähle ein Passwort mit mindestens {MINDESTLAENGE} Zeichen.</p>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Passwort</span>
              <input
                type="password"
                required
                minLength={MINDESTLAENGE}
                autoComplete="new-password"
                value={passwort}
                onChange={(e) => setPasswort(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 focus:border-petrol focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Passwort wiederholen</span>
              <input
                type="password"
                required
                minLength={MINDESTLAENGE}
                autoComplete="new-password"
                value={wiederholung}
                onChange={(e) => setWiederholung(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 focus:border-petrol focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={sendet || laedt}
              className="w-full rounded-md bg-petrol px-4 py-2 font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
            >
              {sendet ? 'Wird gespeichert …' : 'Passwort speichern'}
            </button>
            {fehler && <p className="text-sm text-red-700">{fehler}</p>}
          </form>
        )}
      </div>
    </div>
  )
}
