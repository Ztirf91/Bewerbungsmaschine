import { Konto, Passwortfeld } from '../components/Konto'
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
    <Konto>
      <div className="space-y-4">
        <h1>Neues Passwort</h1>
        {fertig ? (
          <>
            <p role="status">Passwort gespeichert. Du kannst dich damit künftig anmelden.</p>
            <Link to="/" className="hauptaktion">
              Weiter
            </Link>
          </>
        ) : (
          <form onSubmit={(e) => void absenden(e)} className="space-y-4">
            <p className="text-tinte/85">Wähle ein Passwort mit mindestens {MINDESTLAENGE} Zeichen.</p>
            <Passwortfeld wert={passwort} setze={setPasswort} minimum={MINDESTLAENGE} />
            <Passwortfeld wert={wiederholung} setze={setWiederholung} minimum={MINDESTLAENGE} wiederholen />
            <button
              type="submit"
              disabled={sendet || laedt}
              className="hauptaktion"
            >
              {sendet ? 'Wird gespeichert …' : 'Passwort speichern'}
            </button>
            {fehler && <p className="text-sm" role="alert">{fehler}</p>}
          </form>
        )}
      </div>
    </Konto>
  )
}
