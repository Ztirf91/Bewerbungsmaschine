import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Eingabefeld, eingabeKlassen } from '../components/Eingabefeld'
import { KreativitaetAuswahl } from '../components/KreativitaetAuswahl'
import { erstelleBewerbung } from '../lib/api'
import { formatiereDatum } from '../lib/datum'
import { lesePdfText } from '../lib/pdf'
import { abmelden, ladeProfil } from '../lib/supabase'
import type { FruehereBewerbung, Kreativitaet } from '../types'

type Quelle = 'text' | 'url' | 'pdf'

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
        tipp: 'Öffne die Anzeige im Browser, markiere den Text (Strg+A, Strg+C) und füge ihn im Reiter „Text“ ein.',
      }
    case 'kein_profil':
      return {
        titel: 'Es gibt noch kein Profil.',
        ursache: 'Ohne Lebenslauf weiß die KI nicht, was sie über dich schreiben soll.',
        tipp: 'Lege zuerst dein Profil an.',
        linkZumProfil: true,
      }
    case 'zu_wenig_angaben':
      return {
        titel: 'Im Profil steht zu wenig über dich.',
        ursache: 'Lebenslauf und Ergänzungen sind zusammen sehr kurz. Bei eingescannten PDFs wird oft kein Text erkannt.',
        tipp: 'Ergänze auf der Profilseite deinen Lebenslauf oder die Ergänzungen.',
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

/** Fortschrittstexte nach vergangener Zeit. Grobe Schätzung – n8n meldet keinen echten Zwischenstand. */
function fortschrittText(sekunden: number) {
  if (sekunden < 8) return 'Anzeige wird gelesen …'
  if (sekunden < 25) return 'Anzeige wird analysiert …'
  if (sekunden < 45) return 'Passung zu deinem Profil wird geplant …'
  if (sekunden < 90) return 'Anschreiben wird geschrieben …'
  return 'Feinschliff: Floskeln werden entfernt …'
}

export function NeueBewerbungPage() {
  const { session } = useAuth()
  const userId = session?.user.id
  const navigate = useNavigate()

  const [profilOk, setProfilOk] = useState<boolean | null>(null) // null = wird geprüft
  const [quelle, setQuelle] = useState<Quelle>('text')
  const [jobText, setJobText] = useState('')
  const [jobUrl, setJobUrl] = useState('')
  const [pdfName, setPdfName] = useState('')
  const [liestPdf, setLiestPdf] = useState(false)
  const [hinweise, setHinweise] = useState('')
  const [kreativitaet, setKreativitaet] = useState<Kreativitaet>(3)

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
    ladeProfil(userId).then(({ profil }) => {
      if (abgebrochen) return
      const laenge = (profil?.cv_text ?? '').trim().length + (profil?.zusatz ?? '').trim().length
      setProfilOk(laenge >= 60)
    })
    return () => {
      abgebrochen = true
    }
  }, [userId])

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
    setSekunden(0)
    setLaeuft(true)
    setMeldung(null)
    setDuplikat(null)

    const ergebnis = await erstelleBewerbung({
      ...(text ? { job_text: text } : { job_url: url }),
      hinweise: hinweise.trim() || undefined,
      kreativitaet,
      trotz_duplikat: trotzDuplikat,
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

  if (profilOk === null) return <p className="text-gray-600">Wird geladen …</p>

  if (!profilOk) {
    return (
      <section className="max-w-xl">
        <h1 className="mb-2 text-2xl font-semibold">Neue Bewerbung</h1>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <p className="mb-2 font-medium">Zuerst brauchst du ein Profil mit Lebenslauf.</p>
          <p className="mb-3 text-sm">
            Die KI schreibt das Anschreiben aus deinem Lebenslauf. Lege ihn einmal an, danach kannst du beliebig viele
            Bewerbungen erstellen.
          </p>
          <Link to="/profil" className="inline-block rounded-md bg-blue-900 px-4 py-2 text-sm font-medium text-white">
            Zum Profil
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
          Füge die Stellenanzeige ein. Die App schreibt daraus einen Entwurf, den du danach prüfen und anpassen kannst.
        </p>
      </div>

      <fieldset disabled={laeuft} className="space-y-4 rounded-lg border border-gray-200 bg-white p-4">
        <legend className="px-1 font-medium">Stellenanzeige</legend>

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
                quelle === wert ? 'border-blue-900 text-blue-900' : 'border-transparent text-gray-600 hover:text-gray-900',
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

        {quelle === 'pdf' && (
          <div className="space-y-3">
            <label className="inline-block cursor-pointer rounded-md border border-blue-900 px-4 py-2 text-sm font-medium text-blue-900 hover:bg-blue-50">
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
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4" role="status" aria-live="polite">
          <div className="flex items-center gap-3">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-900 border-t-transparent" />
            <span className="font-medium text-blue-900">{fortschrittText(sekunden)}</span>
          </div>
          <p className="mt-2 text-sm text-blue-900/80">
            Das dauert meist 30 bis 90 Sekunden ({sekunden} s). Bitte lass diese Seite offen.
          </p>
        </div>
      ) : (
        !duplikat && (
          <button
            type="submit"
            disabled={liestPdf}
            className="rounded-md bg-blue-900 px-5 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Anschreiben erstellen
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
        <Link to="/profil" className="mt-2 inline-block font-medium underline">
          Zum Profil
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
          className="rounded-md bg-blue-900 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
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
