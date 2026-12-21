import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { MaschinenBild } from '../maschine/MaschinenBild'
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

function feldKlasse() {
  return 'w-full rounded-md border border-gray-300 px-3 py-2 focus:border-petrol focus:outline-none'
}

export function LoginPage() {
  const { session, laedt } = useAuth()
  // Von der Startseite führt „Zugang anfragen“ mit ?modus=registrieren direkt ins richtige Formular.
  const [modus, setModus] = useState<Modus>(() =>
    new URLSearchParams(window.location.search).get('modus') === 'registrieren' ? 'registrieren' : 'anmelden',
  )
  const [email, setEmail] = useState('')
  const [passwort, setPasswort] = useState('')
  const [wiederholung, setWiederholung] = useState('')
  const [zustand, setZustand] = useState<Zustand>('eingabe')
  const [meldung, setMeldung] = useState<string | null>(null)
  const [linkAlt] = useState(linkIstAbgelaufen)

  useEffect(() => {
    if (!linkAlt) return
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }, [linkAlt])

  if (!laedt && session) {
    return <Navigate to="/" replace />
  }

  function wechsle(neu: Modus) {
    setModus(neu)
    setZustand('eingabe')
    setMeldung(null)
    setPasswort('')
    setWiederholung('')
  }

  async function absenden(event: FormEvent) {
    event.preventDefault()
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
        setMeldung('E-Mail oder Passwort stimmt nicht. Passwort vergessen? Unten kannst du ein neues festlegen.')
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
        setMeldung('Zu dieser Adresse gibt es schon ein Konto. Melde dich damit an, oder leg unten ein neues Passwort fest.')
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
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 werkstatt px-4 py-8">
      <div className="text-center">
        <h1 className="font-titel text-3xl font-bold text-petrol-dunkel sm:text-4xl">Die Bewerbungsmaschine</h1>
        <p className="mt-1 font-titel text-lg text-tinte/70 italic">Weniger verbiegen. Besser passen.</p>
      </div>
      <div className="w-full max-w-2xl">
        <MaschinenBild />
      </div>
      <div className="w-full max-w-sm rounded-2xl border border-petrol/10 bg-white p-6 text-gray-900 shadow-lg shadow-petrol/5">
        <h2 className="mb-1 text-xl font-semibold text-petrol">{titel}</h2>
        <p className="mb-6 text-sm text-gray-600">
          {modus === 'registrieren'
            ? 'Lege E-Mail und Passwort fest. Nach der einmaligen Freigabe meldest du dich damit immer selbst an.'
            : modus === 'vergessen'
              ? 'Wir schicken dir einen Link. Darüber setzt du ein neues Passwort.'
              : modus === 'link'
                ? 'Für Konten, die noch kein Passwort haben. Nach dem Login kannst du eines festlegen.'
                : 'Melde dich mit E-Mail und Passwort an. Die Freigabe braucht es nur einmal.'}
        </p>

        {linkAlt && modus === 'link' && zustand === 'eingabe' && (
          <p role="alert" className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-950">
            Dieser Anmeldelink ist abgelaufen oder wurde schon benutzt. Fordere hier einen neuen an.
          </p>
        )}

        {zustand === 'gesendet' ? (
          <p className="rounded-md bg-green-50 p-3 text-sm text-green-800">
            {modus === 'vergessen'
              ? 'Mail verschickt. Öffne den Link und lege ein neues Passwort fest.'
              : 'Link verschickt. Schau in dein Postfach und klicke auf den Link.'}
          </p>
        ) : zustand === 'bestaetigen' ? (
          <p className="rounded-md bg-green-50 p-3 text-sm text-green-800">
            Konto angelegt. Bitte bestätige zuerst die Mail. Danach wartest du einmal auf die Freigabe.
          </p>
        ) : (
          <form onSubmit={(e) => void absenden(e)} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-medium">E-Mail-Adresse</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={feldKlasse()}
              />
            </label>

            {(modus === 'anmelden' || modus === 'registrieren') && (
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Passwort</span>
                <input
                  type="password"
                  required
                  minLength={modus === 'registrieren' ? MINDESTLAENGE : undefined}
                  autoComplete={modus === 'registrieren' ? 'new-password' : 'current-password'}
                  value={passwort}
                  onChange={(e) => setPasswort(e.target.value)}
                  className={feldKlasse()}
                />
              </label>
            )}

            {modus === 'registrieren' && (
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Passwort wiederholen</span>
                <input
                  type="password"
                  required
                  minLength={MINDESTLAENGE}
                  autoComplete="new-password"
                  value={wiederholung}
                  onChange={(e) => setWiederholung(e.target.value)}
                  className={feldKlasse()}
                />
              </label>
            )}

            <button
              type="submit"
              disabled={zustand === 'sendet'}
              className="w-full rounded-md bg-petrol px-4 py-2 font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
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

            {zustand === 'fehler' && meldung && <p className="text-sm text-red-700">{meldung}</p>}
            {zustand === 'zu_viele' && (
              <p className="text-sm text-red-700">
                Es wurden gerade zu viele Mails verschickt. Bitte versuche es in etwa einer Stunde noch einmal.
              </p>
            )}
          </form>
        )}

        <div className="mt-4 space-y-2 text-sm">
          {modus !== 'anmelden' && (
            <button type="button" onClick={() => wechsle('anmelden')} className="block text-petrol hover:underline">
              Zur Anmeldung mit Passwort
            </button>
          )}
          {modus !== 'registrieren' && (
            <button type="button" onClick={() => wechsle('registrieren')} className="block text-petrol hover:underline">
              Noch kein Zugang? Hier anfragen
            </button>
          )}
          {modus !== 'vergessen' && (
            <button type="button" onClick={() => wechsle('vergessen')} className="block text-petrol hover:underline">
              Passwort vergessen oder noch keines gesetzt
            </button>
          )}
          {modus !== 'link' && (
            <button type="button" onClick={() => wechsle('link')} className="block text-tinte/70 hover:underline">
              Stattdessen Link per E-Mail
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
