import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Eingabefeld, eingabeKlassen } from '../components/Eingabefeld'
import { lesePdfText } from '../lib/pdf'
import { springeZu, useMaschinenKnoepfe } from '../maschine/maschine'
import { ladeProfil, speichereProfil } from '../lib/supabase'
import type { Profil, ProfilEingabe } from '../types'

// Im Formular arbeiten wir nur mit Texten (nie null) – das macht die Eingabefelder einfacher.
type Formular = { [Feld in keyof ProfilEingabe]: string }

const leeresFormular: Formular = {
  vollname: '',
  strasse: '',
  plz_ort: '',
  telefon: '',
  kontakt_email: '',
  cv_text: '',
  zusatz: '',
}

function ausProfil(profil: Profil): Formular {
  return {
    vollname: profil.vollname ?? '',
    strasse: profil.strasse ?? '',
    plz_ort: profil.plz_ort ?? '',
    telefon: profil.telefon ?? '',
    kontakt_email: profil.kontakt_email ?? '',
    cv_text: profil.cv_text ?? '',
    zusatz: profil.zusatz ?? '',
  }
}

/** Leere Felder als null speichern, damit "nichts eingetragen" in der Datenbank eindeutig ist. */
function zuEingabe(formular: Formular): ProfilEingabe {
  const eingabe = {} as ProfilEingabe
  for (const feld of Object.keys(formular) as (keyof Formular)[]) {
    const wert = formular[feld].trim()
    eingabe[feld] = wert === '' ? null : wert
  }
  return eingabe
}

type Meldung = { art: 'erfolg' | 'fehler' | 'hinweis'; text: string } | null

const meldungKlassen = {
  erfolg: 'bg-green-50 text-green-800',
  fehler: 'bg-red-50 text-red-800',
  hinweis: 'bg-amber-50 text-amber-900',
}

export function ProfilPage() {
  const { session } = useAuth()
  const userId = session?.user.id

  const [formular, setFormular] = useState<Formular>(leeresFormular)
  const [laedt, setLaedt] = useState(true)
  const [speichert, setSpeichert] = useState(false)
  const [liestPdf, setLiestPdf] = useState(false)
  const [geaendert, setGeaendert] = useState(false)
  const [zuletztGespeichert, setZuletztGespeichert] = useState<string | null>(null)
  const [meldung, setMeldung] = useState<Meldung>(null)

  // Abkürzung an der Maschine: „Infos zu mir“ = der Lebenslauf.
  useMaschinenKnoepfe({ trichter: { titel: 'Lebenslauf', onClick: () => springeZu('lebenslauf') } })

  // Beim Öffnen der Seite das gespeicherte Profil laden.
  useEffect(() => {
    if (!userId) return
    let abgebrochen = false // falls die Seite verlassen wird, bevor die Antwort da ist

    ladeProfil(userId).then(({ profil, error }) => {
      if (abgebrochen) return
      if (error) {
        setMeldung({ art: 'fehler', text: 'Das Profil konnte nicht geladen werden. Bitte lade die Seite neu.' })
      } else if (profil) {
        setFormular(ausProfil(profil))
        setZuletztGespeichert(profil.aktualisiert_am)
      }
      setLaedt(false)
    })

    return () => {
      abgebrochen = true
    }
  }, [userId])

  function aendern(feld: keyof Formular, wert: string) {
    setFormular((alt) => ({ ...alt, [feld]: wert }))
    setGeaendert(true)
    setMeldung(null)
  }

  async function pdfAusgewaehlt(event: ChangeEvent<HTMLInputElement>) {
    const datei = event.target.files?.[0]
    event.target.value = '' // erlaubt, dieselbe Datei noch einmal auszuwählen
    if (!datei) return

    if (
      formular.cv_text.trim() !== '' &&
      !window.confirm('Der vorhandene Lebenslauf-Text wird durch den Text aus dem PDF ersetzt. Fortfahren?')
    ) {
      return
    }

    setLiestPdf(true)
    setMeldung(null)
    try {
      const text = await lesePdfText(datei)
      if (text === '') {
        setMeldung({
          art: 'hinweis',
          text: 'Das PDF enthält keinen lesbaren Text (eingescannt?). Bitte Text einfügen.',
        })
      } else {
        aendern('cv_text', text)
        setMeldung({
          art: 'hinweis',
          text: 'Text ausgelesen. Bitte prüfe ihn unten, korrigiere ihn bei Bedarf und speichere dann.',
        })
      }
    } catch {
      setMeldung({ art: 'fehler', text: 'Die Datei konnte nicht gelesen werden. Ist es ein gültiges PDF?' })
    } finally {
      setLiestPdf(false)
    }
  }

  async function speichern(event: FormEvent) {
    event.preventDefault()
    if (!userId) return

    setSpeichert(true)
    setMeldung(null)
    const { profil, error } = await speichereProfil(userId, zuEingabe(formular))
    setSpeichert(false)

    if (error || !profil) {
      setMeldung({ art: 'fehler', text: 'Speichern hat nicht geklappt. Bitte versuche es noch einmal.' })
      return
    }
    setFormular(ausProfil(profil))
    setZuletztGespeichert(profil.aktualisiert_am)
    setGeaendert(false)
    setMeldung({ art: 'erfolg', text: 'Profil gespeichert.' })
  }

  if (laedt) {
    return <p className="text-gray-500">Profil wird geladen …</p>
  }

  return (
    <form onSubmit={speichern} className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Profil</h1>
        <p className="mt-1 text-gray-600">
          Diese Angaben nutzt die App für jedes Anschreiben. Du musst sie nur einmal eintragen.
        </p>
      </div>

      <fieldset className="space-y-4 rounded-lg border border-gray-200 bg-white p-4">
        <legend className="px-1 font-medium">Kontaktdaten für den Briefkopf</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Eingabefeld label="Vollständiger Name">
            <input
              className={eingabeKlassen}
              autoComplete="name"
              value={formular.vollname}
              onChange={(e) => aendern('vollname', e.target.value)}
            />
          </Eingabefeld>
          <Eingabefeld label="E-Mail für Bewerbungen">
            <input
              type="email"
              className={eingabeKlassen}
              autoComplete="email"
              value={formular.kontakt_email}
              onChange={(e) => aendern('kontakt_email', e.target.value)}
            />
          </Eingabefeld>
          <Eingabefeld label="Straße und Hausnummer">
            <input
              className={eingabeKlassen}
              autoComplete="street-address"
              value={formular.strasse}
              onChange={(e) => aendern('strasse', e.target.value)}
            />
          </Eingabefeld>
          <Eingabefeld label="PLZ und Ort">
            <input
              className={eingabeKlassen}
              value={formular.plz_ort}
              onChange={(e) => aendern('plz_ort', e.target.value)}
            />
          </Eingabefeld>
          <Eingabefeld label="Telefon">
            <input
              type="tel"
              className={eingabeKlassen}
              autoComplete="tel"
              value={formular.telefon}
              onChange={(e) => aendern('telefon', e.target.value)}
            />
          </Eingabefeld>
        </div>
      </fieldset>

      <fieldset id="lebenslauf" className="space-y-4 rounded-lg border border-gray-200 bg-white p-4">
        <legend className="px-1 font-medium">Lebenslauf</legend>

        <div>
          <label className="inline-block cursor-pointer rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell">
            {liestPdf ? 'PDF wird gelesen …' : 'Lebenslauf-PDF auswählen'}
            <input
              type="file"
              accept="application/pdf"
              className="sr-only"
              disabled={liestPdf}
              onChange={pdfAusgewaehlt}
            />
          </label>
          <p className="mt-1 text-xs text-gray-500">
            Das PDF wird nur in deinem Browser ausgelesen und nicht hochgeladen oder gespeichert.
          </p>
        </div>

        <Eingabefeld
          label="Lebenslauf als Text"
          hinweis="Du kannst den Text hier korrigieren oder direkt einfügen."
        >
          <textarea
            className={`${eingabeKlassen} min-h-80 font-mono text-sm`}
            value={formular.cv_text}
            onChange={(e) => aendern('cv_text', e.target.value)}
          />
        </Eingabefeld>

        <Eingabefeld
          label="Ergänzungen"
          hinweis="Was nicht im Lebenslauf steht, aber helfen kann: Projekte, Ehrenamt, Motivation, Umzugspläne …"
        >
          <textarea
            className={`${eingabeKlassen} min-h-32`}
            value={formular.zusatz}
            onChange={(e) => aendern('zusatz', e.target.value)}
          />
        </Eingabefeld>
      </fieldset>

      {meldung && <p className={`rounded-md p-3 text-sm ${meldungKlassen[meldung.art]}`}>{meldung.text}</p>}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={speichert || liestPdf}
          className="rounded-md bg-petrol px-5 py-2 font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
        >
          {speichert ? 'Wird gespeichert …' : 'Profil speichern'}
        </button>
        <span className="text-sm text-gray-500">
          {geaendert
            ? 'Ungespeicherte Änderungen'
            : zuletztGespeichert
              ? `Zuletzt gespeichert: ${new Date(zuletztGespeichert).toLocaleString('de-DE')}`
              : 'Noch nicht gespeichert'}
        </span>
      </div>
    </form>
  )
}
