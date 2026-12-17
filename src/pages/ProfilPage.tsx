import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Eingabefeld, eingabeKlassen } from '../components/Eingabefeld'
import { Ladehinweis } from '../components/Ladehinweis'
import { LebenslaufBlatt } from '../components/LebenslaufBlatt'
import { UnterschriftKasten } from '../components/UnterschriftKasten'
import { VorlagenAuswahl } from '../components/VorlagenAuswahl'
import {
  PROFIL_MAX,
  alsLebenslauf,
  erstelleLebenslauf,
  lebenslaufDateiname,
  lebenslaufKontakt,
  speichereLebenslauf,
} from '../lib/lebenslauf'
import { erzeugeLebenslaufWord } from '../lib/lebenslaufWord'
import { lesePdfText } from '../lib/pdf'
import { abmelden, ladeProfil, speichereProfil } from '../lib/supabase'
import { speichereDatei } from '../lib/word'
import { useMaschinenArbeit } from '../maschine/maschine'
import type { LebenslaufDokument, Profil, ProfilEingabe } from '../types'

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
  const navigate = useNavigate()

  const [formular, setFormular] = useState<Formular>(leeresFormular)
  const [laedt, setLaedt] = useState(true)
  const [speichert, setSpeichert] = useState(false)
  const [liestPdf, setLiestPdf] = useState(false)
  const [geaendert, setGeaendert] = useState(false)
  const [zuletztGespeichert, setZuletztGespeichert] = useState<string | null>(null)
  const [meldung, setMeldung] = useState<Meldung>(null)
  const [dokument, setDokument] = useState<LebenslaufDokument | null>(null)
  const [erzeugt, setErzeugt] = useState(false)
  const [wordLaeuft, setWordLaeuft] = useState(false)
  const [fassungGeaendert, setFassungGeaendert] = useState(false)
  const [fassungSpeichert, setFassungSpeichert] = useState(false)
  const [fassungStatus, setFassungStatus] = useState<string | null>(null)

  useMaschinenArbeit('lebenslauf', erzeugt, 'Der Lebenslauf wird gesetzt …')

  const kontakt = lebenslaufKontakt({
    strasse: formular.strasse,
    plz_ort: formular.plz_ort,
    telefon: formular.telefon,
    kontakt_email: formular.kontakt_email,
  })

  // Beim Öffnen der Seite das gespeicherte Profil laden.
  useEffect(() => {
    if (!userId) return
    let abgebrochen = false // falls die Seite verlassen wird, bevor die Antwort da ist

    ladeProfil(userId).then(({ profil, error }) => {
      if (abgebrochen) return
      if (error) {
        setMeldung({
          art: 'fehler',
          text: 'Das Profil konnte nicht geladen werden. Vermutlich ist die Internetverbindung unterbrochen. Bitte lade die Seite neu, bevor du etwas einträgst – sonst überschreibst du beim Speichern dein gespeichertes Profil.',
        })
      } else if (profil) {
        setFormular(ausProfil(profil))
        setZuletztGespeichert(profil.aktualisiert_am)
        setDokument(alsLebenslauf(profil.lebenslauf_json))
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
      setMeldung({
        art: 'fehler',
        text: 'Speichern hat nicht geklappt. Vermutlich war die Internetverbindung kurz weg oder die Anmeldung ist abgelaufen. Deine Eingaben stehen noch im Formular – bitte noch einmal speichern, sonst vorher den Text sichern und die Seite neu laden.',
      })
      return
    }
    setFormular(ausProfil(profil))
    setZuletztGespeichert(profil.aktualisiert_am)
    setGeaendert(false)
    setMeldung({ art: 'erfolg', text: 'Gespeichert.' })
  }

  async function lebenslaufErstellen() {
    if (!userId) return
    if (formular.cv_text.trim().length < 40) {
      setMeldung({
        art: 'fehler',
        text: 'Füge zuerst den Lebenslauf-Text ein. Die Fassung übernimmt nur, was dort und bei den Ergänzungen steht.',
      })
      return
    }

    setErzeugt(true)
    setMeldung(null)
    const gespeichert = await speichereProfil(userId, zuEingabe(formular))
    if (gespeichert.error || !gespeichert.profil) {
      setErzeugt(false)
      setMeldung({
        art: 'fehler',
        text: 'Der Text konnte nicht gespeichert werden. Vermutlich war die Verbindung kurz weg. Bitte noch einmal versuchen.',
      })
      return
    }
    setGeaendert(false)
    setZuletztGespeichert(gespeichert.profil.aktualisiert_am)

    const ergebnis = await erstelleLebenslauf(formular.cv_text.trim(), formular.zusatz.trim())
    if (ergebnis.art === 'nicht_angemeldet') {
      await abmelden()
      navigate('/login', { replace: true })
      return
    }
    if (ergebnis.art === 'eingabe') {
      setErzeugt(false)
      setMeldung({ art: 'fehler', text: ergebnis.meldung })
      return
    }
    if (ergebnis.art === 'fehler') {
      setErzeugt(false)
      setMeldung({ art: 'fehler', text: `${ergebnis.titel} ${ergebnis.ursache} ${ergebnis.tipp}` })
      return
    }

    const neu = { ...ergebnis.dokument, vorlage: dokument?.vorlage ?? 'klassisch' }
    const fassung = await speichereLebenslauf(userId, neu)
    setErzeugt(false)
    setDokument(neu)
    setFassungGeaendert(false)
    setFassungStatus(null)
    if (fassung.error) {
      setMeldung({
        art: 'hinweis',
        text: 'Die Fassung ist da, ließ sich aber nicht speichern. Word geht in diesem Tab noch. Nach dem Neuladen ist sie weg. Bitte die Datei supabase/migrations/20261212_lebenslauf.sql im Supabase-SQL-Editor ausführen.',
      })
      return
    }
    setMeldung({ art: 'erfolg', text: 'Lebenslauf gesetzt. Prüfe die Fassung und lade sie als Word oder PDF herunter.' })
  }

  /** Speichert Vorlage und Profiltext der Fassung. Stationen bleiben, wie sie gesetzt wurden. */
  async function fassungSichern(neu: LebenslaufDokument, erfolgstext: string): Promise<boolean> {
    if (!userId) return false
    setDokument(neu)
    setFassungSpeichert(true)
    setFassungStatus(null)
    const { error } = await speichereLebenslauf(userId, neu)
    setFassungSpeichert(false)
    if (error) {
      setFassungStatus('Speichern hat nicht geklappt. Bitte noch einmal versuchen.')
      return false
    }
    setFassungGeaendert(false)
    setFassungStatus(erfolgstext)
    return true
  }

  async function alsPdf() {
    if (!dokument) return
    if (fassungGeaendert && !(await fassungSichern(dokument, 'Gespeichert.'))) return
    window.open('/lebenslauf/druck', '_blank', 'noopener')
  }

  async function alsWord() {
    if (!dokument) return
    setWordLaeuft(true)
    try {
      const blob = await erzeugeLebenslaufWord(formular.vollname.trim(), kontakt, dokument)
      speichereDatei(blob, lebenslaufDateiname(formular.vollname, 'docx'))
    } catch {
      setMeldung({ art: 'fehler', text: 'Die Word-Datei konnte nicht erstellt werden. Bitte noch einmal versuchen.' })
    } finally {
      setWordLaeuft(false)
    }
  }

  if (laedt) {
    return <Ladehinweis text="Profil wird geladen …" />
  }

  return (
    <div className="space-y-8">
      <form onSubmit={speichern} className="space-y-8">
        <div>
          <h1 className="text-2xl font-semibold">Lebenslauf</h1>
          <p className="mt-1 text-gray-600">
            Kontaktdaten und der Text gelten für die Anschreiben. Auf Knopfdruck entsteht daraus eine Fassung zum
            Verschicken, oben mit einem kurzen Absatz zu deinem Profil. Der Text selbst bleibt. Auf der Bewerbung ist
            dieser Absatz die Vorlage: du kannst ihn ändern oder neu schreiben lassen.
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
            {speichert ? 'Wird gespeichert …' : 'Text speichern'}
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

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Fassung zum Verschicken</h2>
          <p className="mt-1 text-sm text-gray-600">
            Die Fassung übernimmt nur Angaben aus dem Text oben. Was dort nicht steht, bleibt leer. Prüfe sie, bevor du
            sie verschickst.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void lebenslaufErstellen()}
          disabled={erzeugt || liestPdf}
          className="rounded-md bg-petrol px-5 py-2 font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
        >
          {erzeugt ? 'Wird gesetzt …' : dokument ? 'Neu setzen' : 'Lebenslauf erstellen'}
        </button>
        {dokument && (
          <div className="space-y-4">
            <VorlagenAuswahl
              wert={dokument.vorlage ?? 'klassisch'}
              gesperrt={fassungSpeichert || erzeugt}
              onWahl={(vorlage) => void fassungSichern({ ...dokument, vorlage }, 'Design gespeichert.')}
            />
            <Eingabefeld
              label="Profiltext"
              hinweis={
                dokument.kurzprofil.trim()
                  ? `Steht in jedem Design oben. ${dokument.kurzprofil.length} von ${PROFIL_MAX} Zeichen.`
                  : 'Noch leer. Ohne Profiltext fehlt oben der Absatz. Schreib zwei, drei Sätze oder lass neu setzen.'
              }
            >
              <textarea
                value={dokument.kurzprofil}
                maxLength={PROFIL_MAX}
                rows={4}
                disabled={fassungSpeichert || erzeugt}
                onChange={(e) => {
                  setDokument({ ...dokument, kurzprofil: e.target.value })
                  setFassungGeaendert(true)
                  setFassungStatus(null)
                }}
                className={eingabeKlassen}
              />
            </Eingabefeld>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  void fassungSichern(
                    { ...dokument, kurzprofil: dokument.kurzprofil.replace(/\s+/g, ' ').trim() },
                    'Profiltext gespeichert.',
                  )
                }
                disabled={!fassungGeaendert || fassungSpeichert || erzeugt}
                className="rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell disabled:opacity-50"
              >
                {fassungSpeichert ? 'Wird gespeichert …' : 'Profiltext speichern'}
              </button>
              {fassungStatus && (
                <span role="status" className="text-sm text-gray-600">
                  {fassungStatus}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void alsWord()}
                disabled={wordLaeuft}
                className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
              >
                {wordLaeuft ? 'Wird erstellt …' : 'Als Word (.docx)'}
              </button>
              <button
                type="button"
                onClick={() => void alsPdf()}
                disabled={fassungSpeichert}
                className="rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell"
              >
                Als PDF
              </button>
            </div>
            <div className="overflow-x-auto">
              <LebenslaufBlatt name={formular.vollname.trim()} kontakt={kontakt} dokument={dokument} />
            </div>
          </div>
        )}
      </section>

      {/* Eigener Bereich außerhalb des Formulars: Die Unterschrift wird sofort gespeichert. */}
      {userId && <UnterschriftKasten userId={userId} />}
    </div>
  )
}
