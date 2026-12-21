import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Konto, Passwortfeld } from '../components/Konto'
import {
  anmeldenMitPasswort,
  registrierenMitPasswort,
  sendeMagicLink,
  sendePasswortLink,
} from '../lib/supabase'

type Modus = 'anmelden' | 'registrieren' | 'link' | 'vergessen'
type Zustand = 'eingabe' | 'sendet' | 'gesendet' | 'fehler' | 'zu_viele' | 'bestaetigen'

const MINDESTLAENGE = 8

function linkIstAbgelaufen(): boolean {
  const hash = window.location.hash
  return hash.includes('otp_expired') || hash.includes('access_denied')
}

export function LoginPage() {
  const navigate = useNavigate()
  const { session, laedt } = useAuth()
  // Von der Startseite führt „Zugang anfragen“ mit ?modus=registrieren direkt ins richtige Formular.
  const [modus, setModus] = useState<Modus>(() =>
    linkIstAbgelaufen() ? 'link' : new URLSearchParams(window.location.search).get('modus') === 'registrieren' ? 'registrieren' : 'anmelden',
  )
  const [email, setEmail] = useState('')
  const [passwort, setPasswort] = useState('')
  const [wiederholung, setWiederholung] = useState('')
  const [zustand, setZustand] = useState<Zustand>('eingabe')
  const [meldung, setMeldung] = useState<string | null>(null)
  const [linkAlt] = useState(linkIstAbgelaufen)

  useEffect(() => {
    if (!linkAlt) return
    navigate({ hash: '', search: window.location.search }, { replace: true })
  }, [linkAlt, navigate])

  if (!laedt && session) {
    return <Navigate to="/" replace />
  }

  function wechsle(neu: Modus) {
    if (zustand === 'sendet') return
    navigate(neu === 'registrieren' ? '/login?modus=registrieren' : '/login', { replace: true })
    window.scrollTo(0, 0)
    setModus(neu)
    setZustand('eingabe')
    setMeldung(null)
    setPasswort('')
    setWiederholung('')
  }

  async function absenden(event: FormEvent) {
    event.preventDefault()
    if (zustand === 'sendet') return
    setMeldung(null)
    const adresse = email.trim()

    if (modus === 'registrieren') {
      if (passwort.length < MINDESTLAENGE) {
        setZustand('fehler')
        setMeldung(`Das Passwort braucht mindestens ${MINDESTLAENGE} Zeichen.`)
        return
      }
      if (passwort !== wiederholung) {
        setZustand('fehler')
        setMeldung('Die beiden Passwörter sind nicht gleich.')
        return
      }
    }

    setZustand('sendet')

    if (modus === 'anmelden') {
      const { error } = await anmeldenMitPasswort(adresse, passwort)
      if (!error) return
      setZustand('fehler')
      // Supabase unterscheidet: Adresse noch nicht bestätigt, zu viele Versuche, falsche Angaben.
      if (error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message)) {
        setMeldung('Diese Adresse ist noch nicht bestätigt. Öffne den Link in der Mail, die nach dem Anlegen des Kontos kam. Danach klappt die Anmeldung.')
      } else if (error.status === 429) {
        setMeldung('Zu viele Versuche. Bitte warte ein paar Minuten und versuch es dann noch einmal.')
      } else {
        setMeldung('E-Mail oder Passwort stimmt nicht. Passwort vergessen? Fordere unten einen Link zum Zurücksetzen an.')
      }
      return
    }

    if (modus === 'registrieren') {
      const { data, error } = await registrierenMitPasswort(adresse, passwort)
      if (error) {
        setZustand(error.status === 429 ? 'zu_viele' : 'fehler')
        setMeldung(
          error.status === 429
            ? 'Gerade wurden zu viele Mails verschickt. Bitte in etwa einer Stunde noch einmal versuchen.'
            : 'Das Konto konnte nicht angelegt werden. Vielleicht gibt es die Adresse schon – dann einfach anmelden.',
        )
        return
      }
      // Gibt es die Adresse schon, meldet Supabase keinen Fehler, schickt aber auch keine Mail.
      // Erkennbar daran, dass das zurückgegebene Konto keine Anmeldewege hat.
      if (data.user && (data.user.identities ?? []).length === 0) {
        setZustand('fehler')
        setMeldung('Zu dieser Adresse gibt es schon ein Konto. Melde dich damit an, oder fordere unten ein neues Passwort an.')
        return
      }
      // Ohne Sitzung muss die Adresse erst per Mail bestätigt werden.
      if (!data.session) {
        setZustand('bestaetigen')
        return
      }
      return
    }

    if (modus === 'vergessen') {
      const { error } = await sendePasswortLink(adresse)
      if (!error) {
        setZustand('gesendet')
        return
      }
      setZustand(error.status === 429 ? 'zu_viele' : 'fehler')
      setMeldung('Die Mail konnte nicht verschickt werden. Bitte Adresse prüfen oder später noch einmal versuchen.')
      return
    }

    const { error } = await sendeMagicLink(adresse)
    if (!error) {
      setZustand('gesendet')
      return
    }
    setZustand(error.status === 429 ? 'zu_viele' : 'fehler')
    setMeldung('Der Link konnte nicht verschickt werden. Bitte prüfe die Adresse oder versuche es in einer Minute noch einmal.')
  }

  const titel =
    modus === 'registrieren'
      ? 'Zugang anfragen'
      : modus === 'vergessen'
        ? 'Passwort festlegen'
        : modus === 'link'
          ? 'Link per E-Mail'
          : 'Anmelden'

  return (
    <Konto>
      <h1 aria-live="polite">{titel}</h1>
      <p className="mb-6">
        {modus === 'registrieren'
          ? 'Wähle ein Passwort mit mindestens 8 Zeichen. Nach der einmaligen Freigabe kannst du dich damit anmelden.'
          : modus === 'vergessen'
            ? 'Wir schicken dir einen Link. Darüber setzt du ein neues Passwort.'
            : modus === 'link'
              ? 'Wir schicken dir einen Link, mit dem du dich ohne Passwort anmelden kannst.'
              : 'Melde dich mit deiner E-Mail-Adresse und deinem Passwort an.'}
      </p>

      {linkAlt && modus === 'link' && zustand === 'eingabe' && (
        <p role="alert" className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-950">
          Dieser Anmeldelink ist abgelaufen oder wurde schon benutzt. Fordere hier einen neuen an.
        </p>
      )}

      {zustand === 'gesendet' ? (
        <p role="status">
          {modus === 'vergessen'
            ? 'Mail verschickt. Öffne den Link und lege ein neues Passwort fest.'
            : 'Link verschickt. Schau in dein Postfach und klicke auf den Link.'}
        </p>
      ) : zustand === 'bestaetigen' ? (
        <p role="status">
          Bestätige deine E-Mail-Adresse über den Link in deinem Postfach. Danach prüft der Betreiber deine Anfrage.
        </p>
      ) : (
        <form key={modus} onSubmit={(e) => void absenden(e)} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">E-Mail-Adresse</span>
            <input
              type="email"
              required
              name="email" autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          {(modus === 'anmelden' || modus === 'registrieren') && (
            <Passwortfeld wert={passwort} setze={setPasswort} minimum={modus === 'registrieren' ? MINDESTLAENGE : undefined} />
          )}
          {modus === 'registrieren' && (
            <Passwortfeld wert={wiederholung} setze={setWiederholung} minimum={MINDESTLAENGE} wiederholen />
          )}

          <button
            type="submit"
            disabled={zustand === 'sendet'}
            className="hauptaktion"
          >
            {zustand === 'sendet'
              ? 'Bitte warten …'
              : modus === 'registrieren'
                ? 'Zugang anfragen'
                : modus === 'vergessen'
                  ? 'Link schicken'
                  : modus === 'link'
                    ? 'Login-Link anfordern'
                    : 'Anmelden'}
          </button>

          {zustand === 'fehler' && meldung && <p role="alert">{meldung}</p>}
          {zustand === 'zu_viele' && (
            <p role="alert">
              Es wurden gerade zu viele Mails verschickt. Bitte versuche es in etwa einer Stunde noch einmal.
            </p>
          )}
        </form>
      )}

      <div className="kontowechsel" hidden={zustand === 'sendet'}>
        {modus !== 'anmelden' && (
          <button type="button" onClick={() => wechsle('anmelden')}>
            Zur Anmeldung mit Passwort
          </button>
        )}
        {modus !== 'registrieren' && (
          <button type="button" onClick={() => wechsle('registrieren')}>
            Zugang anfragen
          </button>
        )}
        {modus !== 'vergessen' && (
          <button type="button" onClick={() => wechsle('vergessen')}>
            Passwort vergessen?
          </button>
        )}
        {modus !== 'link' && (
          <button type="button" onClick={() => wechsle('link')}>
            Mit E-Mail-Link anmelden
          </button>
        )}
      </div>
    </Konto>
  )
}
