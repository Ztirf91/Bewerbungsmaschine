import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Eingabefeld, eingabeKlassen } from '../components/Eingabefeld'
import { KreativitaetAuswahl } from '../components/KreativitaetAuswahl'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { erstelleBewerbung } from '../lib/api'
import { formatiereDatum } from '../lib/datum'
import { lesePdfText } from '../lib/pdf'
import { useMaschinenArbeit, useMaschinenRegler } from '../maschine/maschine'
import { starteMaschinenTon, stoppeMaschinenTon } from '../maschine/maschinenTon'
import { ladePfade } from '../coach/daten'
import { abmelden, ladeProfil } from '../lib/supabase'
import type { FruehereBewerbung, Idee, Kreativitaet } from '../types'

type Quelle = 'text' | 'url' | 'pdf'

/** Was die Stellensuche mitgibt, wenn jemand dort „Bewerbung vorbereiten“ wählt. */
export interface NeuVorgabe {
  job_text?: string
  job_url?: string
  pfad_id?: string
  titel?: string
  /** Die Quelle liefert keinen Volltext: Die Person fügt den Text selbst ein, der Link bleibt an der Bewerbung. */
  text_selbst?: boolean
}

/** Eine Meldung mit Ursache und Tipp – damit klar ist, was passiert ist und was man tun kann. */
interface Meldung {
  titel: string
  ursache?: string
  tipp?: string
  linkZumProfil?: boolean
}

/** Übersetzt die Fehlercodes von n8n (Antwort 400) in verständliche Hinweise. */
function meldungFuerCode(code: string, meldungVonN8n: string): Meldung {
  switch (code) {
    case 'url_nicht_lesbar':
      return {
        titel: 'Die Anzeige ließ sich über den Link nicht abrufen.',
        ursache:
          'Viele Jobportale (z. B. StepStone, Indeed, LinkedIn) sperren automatische Abrufe oder laden den Text erst per Skript nach.',
        tipp: 'Öffne die Anzeige im Browser und füge den Text im Reiter „Text“ ein (Strg+A, Strg+C) – oder speichere sie als PDF (Strg+P → „Als PDF speichern“) und lade sie im Reiter „PDF“ hoch.',
      }
    case 'kein_profil':
      return {
        titel: 'Es gibt noch keinen Lebenslauf.',
        ursache: 'Ohne Lebenslauf weiß die KI nicht, was sie über dich schreiben soll.',
        tipp: 'Lege zuerst deinen Lebenslauf an.',
        linkZumProfil: true,
      }
    case 'zu_wenig_angaben':
      return {
        titel: 'Im Lebenslauf steht zu wenig über dich.',
        ursache: 'Lebenslauf und Ergänzungen sind zusammen sehr kurz. Bei eingescannten PDFs wird oft kein Text erkannt.',
        tipp: 'Ergänze auf der Seite Lebenslauf den Text oder die Ergänzungen.',
        linkZumProfil: true,
      }
    case 'keine_anzeige':
      return {
        titel: 'Es kam keine Stellenanzeige an.',
        ursache: 'Das Textfeld war leer oder der Link beginnt nicht mit http.',
        tipp: 'Anzeigentext einfügen oder einen vollständigen Link angeben.',
      }
    default:
      return { titel: meldungVonN8n }
  }
}

/**
 * Portale, die Abrufe vom n8n-Server blockieren (getestet: StepStone antwortet dem Server gar nicht).
 * Bei diesen Links weist die App sofort auf Text/PDF hin, statt den Nutzer 20 s warten zu lassen.
 */
const GESPERRTE_PORTALE: Record<string, string> = {
  'stepstone.': 'StepStone',
  'indeed.': 'Indeed',
  'linkedin.': 'LinkedIn',
  'xing.': 'XING',
  'glassdoor.': 'Glassdoor',
}

function gesperrtesPortal(url: string): string | null {
  const klein = url.toLowerCase()
  for (const [teil, name] of Object.entries(GESPERRTE_PORTALE)) {
    if (klein.includes(teil)) return name
  }
  return null
}

/**
 * Fortschrittstexte nach vergangener Zeit, passend zu den Stationen der Maschine im Video.
 * Grobe Schätzung – n8n meldet keinen echten Zwischenstand.
 */
function fortschrittText(sekunden: number) {
  if (sekunden < 8) return 'Infos zu dir und der Stelle werden eingelesen …'
  if (sekunden < 25) return 'Anzeige wird analysiert …'
  if (sekunden < 45) return 'Stärken-Scanner: Belege werden zugeordnet …'
  if (sekunden < 80) return 'Anschreiben wird geschrieben …'
  return 'Floskelfilter: Floskeln werden aussortiert …'
}

export function NeueBewerbungPage() {
  const { session } = useAuth()
  const userId = session?.user.id
  const navigate = useNavigate()
  const vorgabe = (useLocation().state ?? {}) as NeuVorgabe

  const [profilOk, setProfilOk] = useState<boolean | null>(null) // null = wird geprüft
  const [profilLadeFehler, setProfilLadeFehler] = useState(false)
  const [quelle, setQuelle] = useState<Quelle>(vorgabe.job_text || vorgabe.text_selbst || !vorgabe.job_url ? 'text' : 'url')
  const [jobText, setJobText] = useState(vorgabe.job_text ?? '')
  const [jobUrl, setJobUrl] = useState(vorgabe.job_url ?? '')
  const [pfade, setPfade] = useState<Idee[]>([])
  /** null = noch nichts gewählt. Dann gilt die Vorgabe aus der Stellensuche oder der einzige Pfad. */
  const [pfadWahl, setPfadWahl] = useState<string | null>(null)
  const pfadId = pfadWahl ?? vorgabe.pfad_id ?? (pfade.length === 1 ? pfade[0]!.id : '')
  const [pdfName, setPdfName] = useState('')
  const [liestPdf, setLiestPdf] = useState(false)
  const [hinweise, setHinweise] = useState('')
  const [kreativitaet, setKreativitaet] = useState<Kreativitaet>(3)
  /** false: erst prüfen, ob sich die Bewerbung lohnt. true: Anschreiben gleich mitschreiben. */
  const [gleichSchreiben, setGleichSchreiben] = useState(false)

  const [laeuft, setLaeuft] = useState(false)
  const [sekunden, setSekunden] = useState(0)
  const [meldung, setMeldung] = useState<Meldung | null>(null)
  const [duplikat, setDuplikat] = useState<FruehereBewerbung | null>(null)
  // useRef statt useState: ändert sich sofort und verhindert so doppeltes Absenden bei schnellem Doppelklick.
  const sendetGerade = useRef(false)

  // Ohne Profil (mit Lebenslauf) ist „Neue Bewerbung“ gesperrt.
  useEffect(() => {
    if (!userId) return
    let abgebrochen = false
    ladeProfil(userId).then(({ profil, error }) => {
      if (abgebrochen) return
      if (error) {
        setProfilLadeFehler(true)
        return
      }
      const laenge = (profil?.cv_text ?? '').trim().length + (profil?.zusatz ?? '').trim().length
      setProfilOk(laenge >= 60)
    })
    return () => {
      abgebrochen = true
    }
  }, [userId])

  useEffect(() => {
    let abgebrochen = false
    ladePfade().then(({ pfade: geladen }) => {
      if (!abgebrochen) setPfade(geladen)
    })
    return () => {
      abgebrochen = true
    }
  }, [])

  // Sekundenzähler für die Fortschrittsanzeige, solange n8n arbeitet.
  useEffect(() => {
    if (!laeuft) return
    const intervall = setInterval(() => setSekunden((s) => s + 1), 1000)
    return () => clearInterval(intervall)
  }, [laeuft])

  // Warnung, falls jemand während der Erstellung den Tab schließt.
  useEffect(() => {
    if (!laeuft) return
    const warnen = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warnen)
    return () => window.removeEventListener('beforeunload', warnen)
  }, [laeuft])

  // Das Drehrad „Mehr Ich“ an der Maschine ist mit der Kreativitäts-Auswahl verbunden.
  useMaschinenRegler(kreativitaet, setKreativitaet)

  // Der großen Maschine melden: Video läuft, Fortschritt steht darunter.
  const statusText = fortschrittText(sekunden)
  useMaschinenArbeit('neue-bewerbung', laeuft, statusText)
  useEffect(() => {
    if (laeuft) return () => stoppeMaschinenTon()
    stoppeMaschinenTon()
  }, [laeuft])

  // Abkürzungen an der Maschine (dieselben Funktionen gibt es im Formular).

  async function pdfAusgewaehlt(event: ChangeEvent<HTMLInputElement>) {
    const datei = event.target.files?.[0]
    event.target.value = ''
    if (!datei) return
    setLiestPdf(true)
    setMeldung(null)
    try {
      const text = await lesePdfText(datei)
      if (text === '') {
        setMeldung({
          titel: 'Das PDF enthält keinen lesbaren Text.',
          ursache: 'Vermutlich ist es eingescannt oder ein Foto.',
          tipp: 'Bitte den Anzeigentext im Reiter „Text“ einfügen.',
        })
        setPdfName('')
      } else {
        setJobText(text)
        setPdfName(datei.name)
      }
    } catch {
      setMeldung({ titel: 'Die Datei konnte nicht gelesen werden.', ursache: 'Ist es ein gültiges PDF?' })
    } finally {
      setLiestPdf(false)
    }
  }

  async function absenden(trotzDuplikat: boolean) {
    if (sendetGerade.current) return
    const text = quelle === 'url' ? '' : jobText.trim()
    const url = quelle === 'url' ? jobUrl.trim() : ''
    if (!text && !url) {
      setMeldung({
        titel: quelle === 'url' ? 'Bitte einen Link angeben.' : 'Bitte zuerst die Stellenanzeige einfügen.',
      })
      return
    }
    if (url && !/^https?:\/\//i.test(url)) {
      setMeldung({ titel: 'Der Link muss mit http:// oder https:// beginnen.' })
      return
    }

    sendetGerade.current = true
    starteMaschinenTon()
    setSekunden(0)
    setLaeuft(true)
    setMeldung(null)
    setDuplikat(null)

    // Kommt der Text aus der Stellensuche, wandert der Link zur Anzeige mit in die Bewerbung.
    const herkunft =
      quelle !== 'url' && (vorgabe.text_selbst || text === (vorgabe.job_text ?? '').trim()) ? vorgabe.job_url : undefined
    const ergebnis = await erstelleBewerbung({
      ...(text ? { job_text: text, ...(herkunft ? { job_url: herkunft } : {}) } : { job_url: url }),
      ...(pfadId && pfade.some((pfad) => pfad.id === pfadId) ? { pfad_id: pfadId } : {}),
      hinweise: hinweise.trim() || undefined,
      kreativitaet,
      trotz_duplikat: trotzDuplikat,
      nur_pruefen: !gleichSchreiben,
    })

    sendetGerade.current = false
    setLaeuft(false)

    switch (ergebnis.art) {
      case 'ok':
        navigate(`/bewerbung/${ergebnis.daten.bewerbung_id}`)
        return
      case 'duplikat':
        setDuplikat(ergebnis.frueher)
        return
      case 'eingabe':
        if (ergebnis.code === 'url_nicht_lesbar') setQuelle('text')
        setMeldung(meldungFuerCode(ergebnis.code, ergebnis.meldung))
        return
      case 'nicht_angemeldet':
        await abmelden()
        navigate('/login', { replace: true })
        return
      case 'fehler':
        setMeldung({ titel: ergebnis.titel, ursache: ergebnis.ursache, tipp: ergebnis.tipp })
        return
    }
  }

  function formularAbsenden(event: FormEvent) {
    event.preventDefault()
    void absenden(false)
  }

  if (profilLadeFehler) {
    return (
      <LadeFehler
        titel="Dein Profil konnte nicht geprüft werden."
        text="Vermutlich ist die Internetverbindung unterbrochen oder die Datenbank kurz nicht erreichbar. Ohne Profil kann die KI kein Anschreiben schreiben."
      />
    )
  }
  if (profilOk === null) return <Ladehinweis text="Profil wird geprüft …" />

  if (!profilOk) {
    return (
      <section className="max-w-xl">
        <h1 className="mb-2 text-2xl font-semibold">Neue Bewerbung</h1>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <p className="mb-2 font-medium">Zuerst brauchst du einen Lebenslauf.</p>
          <p className="mb-3 text-sm">
            Die KI schreibt das Anschreiben aus deinem Lebenslauf. Lege ihn einmal an, danach kannst du beliebig viele
            Bewerbungen erstellen.
          </p>
          <Link to="/lebenslauf" className="inline-block rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white">
            Zum Lebenslauf
          </Link>
        </div>
      </section>
    )
  }

  return (
    <form onSubmit={formularAbsenden} className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Neue Bewerbung</h1>
        <p className="mt-1 text-gray-600">
          Füge die Stellenanzeige ein. Die App prüft zuerst, wie gut du passt und wo Lücken sind. Danach entscheidest
          du, ob und wie das Anschreiben geschrieben wird.
        </p>
      </div>

      <fieldset id="stellenanzeige" disabled={laeuft} className="space-y-4 rounded-lg border border-gray-200 bg-white p-4">
        <legend className="px-1 font-medium">Stellenanzeige</legend>
        {vorgabe.titel && !vorgabe.text_selbst && (
          <p className="rounded-md bg-petrol-hell/60 px-3 py-2 text-sm">
            Aus der Stellensuche übernommen: <span className="font-medium">{vorgabe.titel}</span>. Prüf den Text, bevor du
            startest.
          </p>
        )}
        {vorgabe.text_selbst && vorgabe.job_url && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">
            Zu <span className="font-medium">{vorgabe.titel ?? 'dieser Anzeige'}</span> gibt es hier keinen Volltext.{' '}
            <a href={vorgabe.job_url} target="_blank" rel="noopener noreferrer" className="font-medium underline">
              Anzeige öffnen
            </a>
            , den ganzen Text markieren und kopieren (Strg+A, Strg+C) und unten einfügen. Der Link bleibt an der
            Bewerbung gespeichert.
          </p>
        )}

        <div className="flex gap-1 border-b border-gray-200" role="tablist">
          {(
            [
              ['text', 'Text'],
              ['url', 'Link'],
              ['pdf', 'PDF'],
            ] as const
          ).map(([wert, beschriftung]) => (
            <button
              key={wert}
              type="button"
              role="tab"
              aria-selected={quelle === wert}
              onClick={() => {
                setQuelle(wert)
                setMeldung(null)
              }}
              className={[
                '-mb-px border-b-2 px-4 py-2 text-sm font-medium',
                quelle === wert ? 'border-petrol text-petrol' : 'border-transparent text-gray-600 hover:text-gray-900',
              ].join(' ')}
            >
              {beschriftung}
            </button>
          ))}
        </div>

        {quelle === 'text' && (
          <Eingabefeld label="Text der Anzeige" hinweis="Am besten die ganze Anzeige kopieren, auch Kontaktdaten und Frist.">
            <textarea
              className={`${eingabeKlassen} min-h-64 text-sm`}
              value={jobText}
              onChange={(e) => setJobText(e.target.value)}
            />
          </Eingabefeld>
        )}

        {quelle === 'url' && (
          <Eingabefeld
            label="Link zur Anzeige"
            hinweis="Klappt nicht bei jedem Portal. Wenn der Abruf gesperrt ist, sagt dir die App Bescheid."
          >
            <input
              type="url"
              inputMode="url"
              placeholder="https://…"
              className={eingabeKlassen}
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
            />
          </Eingabefeld>
        )}

        {quelle === 'url' && gesperrtesPortal(jobUrl) && (
          <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-900" role="status">
            <p className="font-medium">Links von {gesperrtesPortal(jobUrl)} funktionieren hier meist nicht.</p>
            <p className="mt-1">
              Das Portal sperrt automatische Abrufe. Öffne die Anzeige im Browser und füge den Text ein (Strg+A, Strg+C) –
              oder speichere sie als PDF (Strg+P → „Als PDF speichern“).
            </p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => setQuelle('text')} className="rounded-md bg-petrol px-3 py-1 text-white">
                Text einfügen
              </button>
              <button type="button" onClick={() => setQuelle('pdf')} className="rounded-md border border-petrol px-3 py-1 text-petrol">
                PDF hochladen
              </button>
            </div>
          </div>
        )}

        {quelle === 'pdf' && (
          <div className="space-y-3">
            <label className="inline-block cursor-pointer rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell">
              {liestPdf ? 'PDF wird gelesen …' : 'Anzeige als PDF auswählen'}
              <input type="file" accept="application/pdf" className="sr-only" disabled={liestPdf} onChange={pdfAusgewaehlt} />
            </label>
            <p className="text-xs text-gray-500">Das PDF wird nur in deinem Browser ausgelesen und nicht gespeichert.</p>
            {pdfName && (
              <Eingabefeld label={`Ausgelesener Text aus „${pdfName}“`} hinweis="Du kannst den Text hier noch korrigieren.">
                <textarea
                  className={`${eingabeKlassen} min-h-48 text-sm`}
                  value={jobText}
                  onChange={(e) => setJobText(e.target.value)}
                />
              </Eingabefeld>
            )}
          </div>
        )}
      </fieldset>

      <fieldset disabled={laeuft} className="space-y-4 rounded-lg border border-gray-200 bg-white p-4">
        <legend className="px-1 font-medium">Wünsche</legend>
        {pfade.length > 0 && (
          <Eingabefeld
            label="Zu welchem Pfad gehört diese Bewerbung?"
            hinweis="Damit zählt ihr Ergebnis im Karrierecoach auf den richtigen Pfad. Du kannst das später an der Bewerbung ändern."
          >
            <select className={eingabeKlassen} value={pfadId} onChange={(e) => setPfadWahl(e.target.value)}>
              <option value="">Kein Pfad</option>
              {pfade.map((pfad) => (
                <option key={pfad.id} value={pfad.id}>
                  {pfad.titel}
                </option>
              ))}
            </select>
          </Eingabefeld>
        )}
        <Eingabefeld
          label="Hinweise fürs Anschreiben (optional)"
          hinweis="Z. B. „Umzug nach Leipzig erwähnen“, „frühester Start 1. März“, „Projekt X betonen“."
        >
          <textarea
            className={`${eingabeKlassen} min-h-20`}
            value={hinweise}
            onChange={(e) => setHinweise(e.target.value)}
          />
        </Eingabefeld>
        <KreativitaetAuswahl wert={kreativitaet} onAendern={setKreativitaet} gesperrt={laeuft} />
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={gleichSchreiben}
            onChange={(e) => setGleichSchreiben(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-petrol"
          />
          <span>
            Anschreiben gleich mitschreiben
            <span className="block text-xs text-gray-500">
              Schneller, aber ohne deine Entscheidungen zu den Lücken. Ohne Haken siehst du erst die Prüfung.
            </span>
          </span>
        </label>
      </fieldset>

      {meldung && <MeldungAnzeige meldung={meldung} />}

      {duplikat && (
        <DuplikatHinweis
          frueher={duplikat}
          onTrotzdem={() => void absenden(true)}
          onAbbrechen={() => setDuplikat(null)}
        />
      )}

      {laeuft ? (
        <div className="rounded-lg border border-petrol-rand bg-petrol-hell p-4" role="status">
          <div className="flex items-center gap-3">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-petrol border-t-transparent" />
            <span className="text-schimmer font-medium">{statusText}</span>
          </div>
          <p className="mt-2 text-sm text-petrol/80">
            Die Maschine arbeitet – {gleichSchreiben ? 'das dauert meist 30 bis 90 Sekunden' : 'die Prüfung dauert meist 15 bis 40 Sekunden'} ({sekunden} s). Bitte lass diese Seite offen.
          </p>
        </div>
      ) : (
        !duplikat && (
          <button
            type="submit"
            disabled={liestPdf}
            className="rounded-md bg-petrol px-5 py-2 font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
          >
            {gleichSchreiben ? 'Prüfen und Anschreiben erstellen' : 'Anzeige prüfen'}
          </button>
        )
      )}
    </form>
  )
}

function MeldungAnzeige({ meldung }: { meldung: Meldung }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">
      <p className="font-medium">{meldung.titel}</p>
      {meldung.ursache && <p className="mt-1">Vermutliche Ursache: {meldung.ursache}</p>}
      {meldung.tipp && <p className="mt-1">Was du tun kannst: {meldung.tipp}</p>}
      {meldung.linkZumProfil && (
        <Link to="/lebenslauf" className="mt-2 inline-block font-medium underline">
          Zum Lebenslauf
        </Link>
      )}
    </div>
  )
}

interface DuplikatProps {
  frueher: FruehereBewerbung
  onTrotzdem: () => void
  onAbbrechen: () => void
}

function DuplikatHinweis({ frueher, onTrotzdem, onAbbrechen }: DuplikatProps) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900" role="alert">
      <p className="font-medium">Für diese Stelle gibt es schon eine Bewerbung.</p>
      <p className="mt-1 text-sm">
        {frueher.firma} · {frueher.stelle} · angelegt am {formatiereDatum(frueher.erstellt_am)} · Status: {frueher.status}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          to={`/bewerbung/${frueher.id}`}
          className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel"
        >
          Zur bestehenden Bewerbung
        </Link>
        <button
          type="button"
          onClick={onTrotzdem}
          className="rounded-md border border-amber-400 bg-white px-4 py-2 text-sm font-medium hover:bg-amber-100"
        >
          Trotzdem neu erstellen
        </button>
        <button type="button" onClick={onAbbrechen} className="px-2 py-2 text-sm underline">
          Abbrechen
        </button>
      </div>
    </div>
  )
}
