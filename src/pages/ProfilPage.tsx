import { Entwurfsschutz } from '../components/Entwurfsschutz'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Eingabefeld, eingabeKlassen } from '../components/Eingabefeld'
import '../components/bewerbung/dokumente.css'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { LebenslaufBlatt } from '../components/LebenslaufBlatt'
import { LebenslaufJeBewerbung } from '../components/LebenslaufJeBewerbung'
import { ProfilfotoKasten } from '../components/ProfilfotoKasten'
import { UnterschriftKasten } from '../components/UnterschriftKasten'
import { FarbAuswahl } from '../components/FarbAuswahl'
import { VorlagenAuswahl } from '../components/VorlagenAuswahl'
import {
  PROFIL_MAX,
  alsLebenslauf,
  erstelleLebenslauf,
  lebenslaufDateiname,
  lebenslaufKontakt,
  mitFarbe,
  speichereLebenslauf,
} from '../lib/lebenslauf'
import { BEISPIEL_KONTAKT, BEISPIEL_LEBENSLAUF, BEISPIEL_NAME, VORLAGEN } from '../lib/lebenslaufVorlagen'
import { erzeugeLebenslaufWord } from '../lib/lebenslaufWord'
import { profilfotoBytes } from '../lib/profilfoto'
import { lesePdfText } from '../lib/pdf'
import { abmelden, ladeProfil, speichereProfil } from '../lib/supabase'
import { speichereDatei } from '../lib/word'
import { useMaschinenArbeit } from '../maschine/maschine'
import type { LebenslaufDokument, LebenslaufVorlage, Profil, ProfilEingabe } from '../types'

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
  const [ladefehler, setLadefehler] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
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
  /** Gewähltes Format. Gilt schon vor dem ersten Erstellen und bleibt danach an der Fassung. */
  const [vorlage, setVorlage] = useState<LebenslaufVorlage>('klassisch')
  /** Selbst gewählte Hauptfarbe. undefined: die Farbe des Formats. */
  const [farbe, setFarbe] = useState<string | undefined>(undefined)
  const [fotoUrl, setFotoUrl] = useState<string | null>(null)
  const [fotoBild, setFotoBild] = useState<Blob | null>(null)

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
        setLadefehler(true)
      } else if (profil) {
        setFormular(ausProfil(profil))
        setZuletztGespeichert(profil.aktualisiert_am)
        const geladen = alsLebenslauf(profil.lebenslauf_json)
        setDokument(geladen)
        if (geladen?.vorlage) setVorlage(geladen.vorlage)
        setFarbe(geladen?.farbe)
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
    if (!userId || speichert || erzeugt || liestPdf) return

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

    if (dokument && !window.confirm('Die neue Fassung ersetzt deinen formatierten Lebenslauf samt Profiltext. Möchtest du sie jetzt erstellen?')) return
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

    const neu = mitFarbe({ ...ergebnis.dokument, vorlage }, farbe)
    const fassung = await speichereLebenslauf(userId, neu)
    setErzeugt(false)
    setDokument(neu)
    setFassungGeaendert(Boolean(fassung.error))
    setFassungStatus(null)
    if (fassung.error) {
      setMeldung({
        art: 'hinweis',
        text: 'Die Fassung ist noch nicht gespeichert. Lade sie als Word-Datei herunter oder versuche noch einmal, die Fassung zu speichern.',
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
      setFassungGeaendert(true)
      setFassungStatus('Speichern hat nicht geklappt. Bitte noch einmal versuchen.')
      return false
    }
    setFassungGeaendert(false)
    setFassungStatus(erfolgstext)
    return true
  }

  async function vorlageWaehlen(neu: LebenslaufVorlage) {
    setVorlage(neu)
    if (!dokument) return
    await fassungSichern(mitFarbe({ ...dokument, vorlage: neu }, farbe), 'Format gespeichert.')
  }

  async function farbeWaehlen(neu: string | undefined) {
    setFarbe(neu)
    if (!dokument) return
    await fassungSichern(mitFarbe({ ...dokument, vorlage }, neu), 'Farbe gespeichert.')
  }

  async function alsPdf() {
    if (!dokument) return
    if (!fassungGeaendert) {
      window.open('/lebenslauf/druck', '_blank', 'noopener')
      return
    }
    // Den Tab sofort beim Klick öffnen und erst danach speichern: Öffnet man ihn erst nach dem Speichern,
    // hält der Browser das für ein Pop-up und blockiert es.
    const tab = window.open('', '_blank')
    if (!(await fassungSichern(dokument, 'Gespeichert.'))) {
      tab?.close()
      return
    }
    if (tab) {
      tab.opener = null
      tab.location.href = '/lebenslauf/druck'
    } else {
      setMeldung({ art: 'fehler', text: 'Der Browser hat das neue Fenster blockiert. Erlaube Pop-ups für diese Seite und klick noch einmal auf „Als PDF“.' })
    }
  }

  async function alsWord() {
    if (!dokument) return
    setWordLaeuft(true)
    try {
      const blob = await erzeugeLebenslaufWord(
        formular.vollname.trim(),
        kontakt,
        dokument,
        fotoBild ? await profilfotoBytes(fotoBild) : null,
      )
      speichereDatei(blob, lebenslaufDateiname(formular.vollname, 'docx'))
    } catch (grund) {
      console.error('Word-Export Lebenslauf', grund)
      const nachricht = grund instanceof Error ? grund.message : String(grund)
      // Häufigster Grund: Die App wurde aktualisiert, während die Seite offen war. Dann fehlt der Baustein für Word.
      const veraltet = /dynamically imported module|module script|Failed to fetch|Loading chunk/i.test(nachricht)
      setMeldung({
        art: 'fehler',
        text: veraltet
          ? 'Die App wurde inzwischen aktualisiert, deshalb fehlt dieser Seite der Baustein für Word. Lade die Seite neu (Strg+F5) und klick noch einmal. Dein Text ist gespeichert.'
          : `Die Word-Datei konnte nicht erstellt werden (${nachricht.slice(0, 120)}). Lade die Seite neu und versuch es noch einmal. Als Ausweg geht „Als PDF“.`,
      })
    } finally {
      setWordLaeuft(false)
    }
  }

  useEffect(() => {
    if (laedt) return
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [laedt])


  if (ladefehler) {
    return <LadeFehler titel="Dein Profil konnte nicht geladen werden." text="Prüfe deine Verbindung und lade die Seite erneut. Deine gespeicherten Angaben bleiben erhalten." />
  }
  if (laedt) {
    return <Ladehinweis text="Profil wird geladen …" />
  }

  const vorschau = (
    <LebenslaufBlatt
      name={dokument ? formular.vollname.trim() : BEISPIEL_NAME}
      kontakt={dokument ? kontakt : BEISPIEL_KONTAKT}
      dokument={mitFarbe({ ...(dokument ?? BEISPIEL_LEBENSLAUF), vorlage }, farbe)}
      fotoUrl={fotoUrl}
    />
  )
  const vorschauTitel = `${dokument ? 'Vorschau' : 'Beispiel'} · ${VORLAGEN[vorlage].name}`
  const blockiert = erzeugt || speichert || liestPdf
  const vorschauKnopf = (
    <button type="button" className="min-h-11 rounded-md border border-petrol px-4 text-sm font-medium text-petrol hover:bg-petrol-hell" onClick={() => dialog.current?.showModal()}>
      Vorschau öffnen
    </button>
  )

  return (
    <div className="space-y-8">
      <Entwurfsschutz aktiv={geaendert || fassungGeaendert} />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Lebenslauf</h1>
          <p className="mt-2 max-w-xl text-gray-600">
            Dein Text ist die Grundlage für jede Bewerbung. Für Word und PDF kannst du daraus eine eigene Fassung erstellen.
          </p>
        </div>
        {vorschauKnopf}
      </header>

      <nav className="flex flex-wrap gap-x-5 border-y border-tinte/15 text-sm font-medium text-petrol" aria-label="Lebenslauf bearbeiten">
        {[
          ['lebenslauf', 'Inhalt'], ['kontakt', 'Kontakt'], ['gestaltung', 'Gestaltung'],
          ['fassung', 'Fassung & Export'], ['je-bewerbung', 'Je Bewerbung'], ['unterschrift', 'Unterschrift'],
        ].map(([ziel, name]) => (
          <a key={ziel} href={`#${ziel}`} className="inline-flex min-h-11 items-center hover:underline">{name}</a>
        ))}
      </nav>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-8">
          <form id="cv-daten" onSubmit={speichern} className="space-y-6">
            <fieldset id="lebenslauf" disabled={blockiert} className="space-y-4 rounded-2xl border border-petrol/10 bg-white p-4 sm:p-5">
              <legend className="px-1 font-medium">Dein bisheriger Lebenslauf</legend>

              <div>
                <label className="inline-flex min-h-11 items-center cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-petrol rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell">
                  {liestPdf ? 'PDF wird gelesen …' : 'PDF einlesen'}
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="sr-only"
                    disabled={liestPdf}
                    onChange={pdfAusgewaehlt}
                  />
                </label>
                <p className="mt-1 text-xs text-gray-500">
                  Die Datei bleibt im Browser. Prüfe den erkannten Text vor dem Speichern.
                </p>
              </div>

              <Eingabefeld
                label="Lebenslauf als Text"
                hinweis="Du kannst den Text hier korrigieren oder direkt einfügen."
              >
                <textarea
                  className={`${eingabeKlassen} min-h-52 leading-relaxed`}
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

            <fieldset id="kontakt" disabled={blockiert} className="space-y-4 rounded-2xl border border-petrol/10 bg-white p-4 sm:p-5">
              <legend className="px-1 font-medium">Kontaktdaten</legend>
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

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={blockiert}
                className="rounded-md bg-petrol px-5 py-2 font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
              >
                {speichert ? 'Wird gespeichert …' : 'Angaben speichern'}
              </button>
              <span role="status" className="text-sm text-gray-600">
                {geaendert
                  ? 'Ungespeicherte Änderungen'
                  : zuletztGespeichert
                    ? `Zuletzt gespeichert: ${new Date(zuletztGespeichert).toLocaleString('de-DE')}`
                    : 'Noch nicht gespeichert'}
              </span>
            </div>
          </form>

          <section id="gestaltung" className="space-y-5 border-t border-tinte/15 pt-6">
            <VorlagenAuswahl
              wert={vorlage}
              gesperrt={fassungSpeichert || erzeugt}
              fotoUrl={fotoUrl}
              farbe={farbe}
              onWahl={(neu) => void vorlageWaehlen(neu)}
            />
            <FarbAuswahl
              wert={farbe}
              standard={VORLAGEN[vorlage].akzent}
              gesperrt={fassungSpeichert || erzeugt}
              onWahl={(neu) => void farbeWaehlen(neu)}
              onVorschau={setFarbe}
            />
            {dokument && <p role="status" className="text-sm text-gray-600">{fassungSpeichert ? 'Wird gespeichert …' : fassungStatus || 'Format und Farbe werden mit deiner Fassung gespeichert.'}</p>}
            <div className="lg:hidden">{vorschauKnopf}</div>
            {userId && <ProfilfotoKasten userId={userId} onFoto={(url, bild) => { setFotoUrl(url); setFotoBild(bild) }} />}
          </section>

          <section id="fassung" className="space-y-4 border-t border-tinte/15 pt-6">
            <h2 className="font-titel text-2xl text-tinte">Fassung &amp; Export</h2>
            <p className="text-sm text-gray-600">
              {dokument ? 'Hast du Stationen oder Ergänzungen geändert? Erstelle die Fassung neu, um sie zu übernehmen.' : 'Beim Erstellen werden deine Angaben gespeichert. Die KI ordnet deinen Text und deine Ergänzungen in die Vorlage ein.'}
            </p>
            <button
              type="button"
              onClick={() => {
                if (document.querySelector<HTMLFormElement>('#cv-daten')?.reportValidity()) void lebenslaufErstellen()
              }}
              disabled={blockiert || fassungSpeichert}
              className="rounded-md bg-petrol px-5 py-2 font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
            >
              {erzeugt ? 'Lebenslauf wird erstellt …' : dokument ? 'Fassung neu erstellen' : 'Lebenslauf erstellen'}
            </button>
            {dokument && (
              <div className="space-y-4">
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
                    {fassungSpeichert ? 'Wird gespeichert …' : 'Fassung speichern'}
                  </button>
                  {fassungStatus && (
                    <span role="status" className="text-sm text-gray-600">
                      {fassungStatus}
                    </span>
                  )}
                </div>
                {geaendert && <p className="text-sm text-amber-900">Speichere deine Angaben vor dem PDF-Export. Die Druckansicht lädt die gespeicherten Kontaktdaten.</p>}
                <div className="flex flex-wrap gap-2">
                  <div className="lg:hidden">{vorschauKnopf}</div>
                  <button
                    type="button"
                    onClick={() => void alsWord()}
                    disabled={wordLaeuft || erzeugt || fassungSpeichert}
                    className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
                  >
                    {wordLaeuft ? 'Wird erstellt …' : 'Als Word (.docx)'}
                  </button>
                  {/* Ohne ungespeicherte Änderung ein echter Link: Den blockiert kein Browser und er kann nicht still scheitern. */}
                  {!fassungGeaendert && !fassungSpeichert && !erzeugt && (
                    <a
                      href="/lebenslauf/druck"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell"
                    >
                      Als PDF ↗
                    </a>
                  )}
                  <button
                    type="button"
                    hidden={!fassungGeaendert}
                    onClick={() => void alsPdf()}
                    disabled={fassungSpeichert || erzeugt}
                    className="rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell"
                  >
                    Speichern und als PDF
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        <aside aria-label="Lebenslauf-Vorschau" className="sticky top-24 hidden min-w-0 space-y-3 lg:block">
          <h2 className="text-sm font-semibold text-tinte">{vorschauTitel}</h2>
          <div className="cv-vorschau cv-arbeitsprobe">{vorschau}</div>
          <p className="text-sm text-gray-600">
            {dokument ? 'Die Vorschau zeigt deine formatierte Fassung.' : 'Beispieltext, bis du deine erste Fassung erstellst.'}
          </p>
        </aside>
      </div>
      <dialog ref={dialog} aria-labelledby="cv-dialog-titel" className="m-auto w-4xl max-w-full rounded-lg bg-white text-tinte backdrop:bg-black/60">
        <header className="flex flex-wrap items-center justify-between gap-2 p-4">
          <h2 id="cv-dialog-titel" className="font-semibold">{vorschauTitel}</h2>
          <button type="button" className="min-h-11 rounded-md border border-petrol px-4 text-sm font-medium text-petrol" onClick={() => dialog.current?.close()}>Schließen</button>
        </header>
        <div className="cv-vorschau cv-gross">{vorschau}</div>
      </dialog>

      {meldung && (
        <div role={meldung.art === 'fehler' ? 'alert' : 'status'} className={`sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-md border border-current p-3 text-sm ${meldungKlassen[meldung.art]}`}>
          <p>{meldung.text}</p>
          <button type="button" onClick={() => setMeldung(null)} className="min-h-11 underline">Schließen</button>
        </div>
      )}
      <LebenslaufJeBewerbung />
      {userId && <UnterschriftKasten userId={userId} />}
    </div>
  )
}
