import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { formatiereDatumZeit } from '../lib/datum'
import { ladeKiNutzung, ladeKiNutzungSummen, type KiNutzungSumme } from '../lib/supabase'
import { ladeAlleZugaenge, setzeZugangStatus, type Zugang, type ZugangStatus } from '../lib/zugang'
import type { KiNutzung } from '../types'

const PFAD_NAME: Record<string, string> = {
  'bewerbung/erstellen': 'Neue Bewerbung',
  'bewerbung/neu-schreiben': 'Anschreiben neu',
  'lebenslauf/erstellen': 'Lebenslauf setzen',
  'lebenslauf/anpassen': 'Lebenslauf anpassen',
  'coach/sitzung': 'Coach-Sitzung',
  'coach/bild': 'Coach-Bild',
  'coach/welt-karte': 'Weltkarte',
  'coach/pfad': 'Pfad',
  'coach/pfad-pruefung': 'Pfad-Prüfung',
  'coach/konflikte': 'Wünsche abwägen',
  'coach/gespraech': 'Coach-Gespräch',
  'coach/strategie': 'Strategie',
  'stellen/begriffe': 'Stellen-Begriffe',
  'stellen/einordnen': 'Stellen einordnen',
  'gespraech/fragen': 'Gesprächsfragen',
  'gespraech/rueckmeldung': 'Gesprächsrückmeldung',
  'gespraech/geschichte': 'Beispielgeschichte',
  'gespraech/abschrift': 'Antwort eingesprochen',
}

interface Summe {
  aufrufe: number
  tokensEin: number
  tokensAus: number
  kosten: number
}

interface NutzerSumme extends Summe {
  userId: string
  email: string
}

function leer(): Summe {
  return { aufrufe: 0, tokensEin: 0, tokensAus: 0, kosten: 0 }
}

function addiere(summe: Summe, zeile: KiNutzung) {
  summe.aufrufe += 1
  summe.tokensEin += zeile.tokens_ein
  summe.tokensAus += zeile.tokens_aus
  summe.kosten += Number(zeile.kosten_usd) || 0
}

function zahl(wert: number) {
  return wert.toLocaleString('de-DE')
}

function geld(usd: number) {
  // Kleine Beträge immer mit drei Nachkommastellen, damit die Spalte gleichmäßig steht (0,060 $ statt 0,06 $).
  const stellen = usd < 1 ? 3 : 2
  return usd.toLocaleString('de-DE', { style: 'currency', currency: 'USD', minimumFractionDigits: stellen, maximumFractionDigits: stellen })
}

function pfadName(pfad: string) {
  return PFAD_NAME[pfad] ?? pfad
}

function tabelleFehlt(error: { code?: string; message?: string } | null) {
  if (!error) return false
  const text = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase()
  return text.includes('ki_nutzung') || error.code === 'PGRST205' || error.code === '42P01'
}

interface Spalte<T> {
  name: string
  wert: (zeile: T) => ReactNode
  zahl?: boolean
}

/** Auf dem Handy bekommt jeder Eintrag eine eigene beschriftete Zeilengruppe. */
function NutzungsTabelle<T>({ titel, zeilen, schluessel, spalten }: {
  titel: string
  zeilen: T[]
  schluessel: (zeile: T) => string
  spalten: Spalte<T>[]
}) {
  if (!zeilen.length) return null
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold">{titel}</h2>
      <table className="hidden w-full text-left text-sm tabular-nums lg:table">
        <caption className="sr-only">{titel}</caption>
        <thead>
          <tr className="border-b border-tinte/25 text-gray-600">
            {spalten.map(spalte => (
              <th key={spalte.name} scope="col" className={`py-3 pr-4 font-medium last:pr-0 ${spalte.zahl ? 'text-right' : ''}`}>{spalte.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {zeilen.map(zeile => (
            <tr key={schluessel(zeile)} className="border-b border-tinte/10 hover:bg-petrol-hell/30">
              {spalten.map(spalte => (
                <td key={spalte.name} className={`py-3 pr-4 last:pr-0 ${spalte.zahl ? 'text-right whitespace-nowrap' : ''}`}>{spalte.wert(zeile)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y divide-tinte/15 border-y border-tinte/15 lg:hidden">
        {zeilen.map(zeile => (
          <li key={schluessel(zeile)} className="py-4">
            <dl className="grid gap-1 text-sm">
              {spalten.map(spalte => (
                <div key={spalte.name} className="flex items-start justify-between gap-4">
                  <dt className="text-gray-600">{spalte.name}</dt>
                  <dd className="text-right font-medium">{spalte.wert(zeile)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </section>
  )
}

const ZUGANG_NAME: Record<ZugangStatus, string> = {
  angefragt: 'Wartet auf Freigabe',
  freigegeben: 'Freigegeben',
  gesperrt: 'Gesperrt',
}

/** Nur für Admins: wer Zugang angefragt hat und wie darüber entschieden wurde. Offene Anfragen stehen oben. */
function Zugaenge() {
  const { session } = useAuth()
  const [zugaenge, setZugaenge] = useState<Zugang[] | null>(null)
  const [fehler, setFehler] = useState(false)
  /** Konto, dessen Status gerade gespeichert wird. */
  const [arbeitet, setArbeitet] = useState<string | null>(null)
  const [meldung, setMeldung] = useState<string | null>(null)

  async function entscheide(zeile: Zugang, status: 'freigegeben' | 'gesperrt') {
    if (status === 'gesperrt' && !window.confirm(`${zeile.email} sperren? Die Person kommt dann nicht mehr in die App. Ihre Daten bleiben erhalten.`)) return
    setArbeitet(zeile.user_id)
    setMeldung(null)
    const ok = await setzeZugangStatus(zeile.user_id, status)
    setArbeitet(null)
    if (!ok) {
      setMeldung(`Der Status von ${zeile.email} konnte nicht gespeichert werden. Bitte noch einmal versuchen.`)
      return
    }
    // Die Reihenfolge bleibt stehen, damit die Zeile nach dem Klick nicht wegspringt.
    setZugaenge(liste => (liste ?? []).map(eintrag => (
      eintrag.user_id === zeile.user_id ? { ...eintrag, status, entschieden_am: new Date().toISOString() } : eintrag
    )))
    setMeldung(status === 'freigegeben'
      ? `${zeile.email} ist freigegeben. Sag der Person Bescheid, eine Mail bekommt sie von der App nicht.`
      : `${zeile.email} ist gesperrt.`)
  }

  function knoepfe(zeile: Zugang) {
    // Die eigene Zeile bleibt ohne Knöpfe: Admins kommen unabhängig vom Status in die App.
    if (zeile.user_id === session?.user.id) return 'dein Konto'
    const beschaeftigt = arbeitet === zeile.user_id
    return (
      <span className="inline-flex flex-wrap justify-end gap-2">
        {zeile.status !== 'freigegeben' && (
          <button
            type="button"
            disabled={beschaeftigt}
            onClick={() => void entscheide(zeile, 'freigegeben')}
            className="min-h-11 rounded-md border border-petrol px-3 py-1.5 text-sm font-medium text-petrol hover:bg-petrol-hell disabled:opacity-50"
          >
            Freigeben<span className="sr-only">: {zeile.email}</span>
          </button>
        )}
        {zeile.status !== 'gesperrt' && (
          <button
            type="button"
            disabled={beschaeftigt}
            onClick={() => void entscheide(zeile, 'gesperrt')}
            className="min-h-11 rounded-md border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-800 hover:bg-red-50 disabled:opacity-50"
          >
            Sperren<span className="sr-only">: {zeile.email}</span>
          </button>
        )}
      </span>
    )
  }

  useEffect(() => {
    let abgebrochen = false
    ladeAlleZugaenge().then(({ zugaenge: geladen, error }) => {
      if (abgebrochen) return
      if (error) setFehler(true)
      else setZugaenge([...geladen].sort((a, b) => Number(b.status === 'angefragt') - Number(a.status === 'angefragt')))
    })
    return () => {
      abgebrochen = true
    }
  }, [])

  if (fehler) {
    return (
      <section>
        <h2 className="mb-3 text-lg font-semibold">Zugänge</h2>
        <p role="alert" className="text-sm text-gray-700">Die Zugänge konnten nicht geladen werden. Bitte die Seite neu laden.</p>
      </section>
    )
  }
  if (!zugaenge) return null
  const offen = zugaenge.filter(zeile => zeile.status === 'angefragt').length
  return (
    <div className="space-y-2">
      <NutzungsTabelle titel="Zugänge" zeilen={zugaenge} schluessel={zeile => zeile.user_id} spalten={[
        { name: 'Person', wert: zeile => zeile.email },
        { name: 'Status', wert: zeile => ZUGANG_NAME[zeile.status] ?? zeile.status },
        { name: 'Angefragt', wert: zeile => formatiereDatumZeit(zeile.angefragt_am) },
        { name: 'Entschieden', wert: zeile => (zeile.entschieden_am ? formatiereDatumZeit(zeile.entschieden_am) : 'noch nicht') },
        { name: 'Ändern', wert: knoepfe, zahl: true },
      ]} />
      {meldung && <p role="status" className="text-sm font-medium">{meldung}</p>}
      <p className="text-sm text-gray-600">
        {offen === 0 ? 'Keine offene Anfrage.' : offen === 1 ? 'Eine Anfrage ist offen.' : `${offen} Anfragen sind offen.`}{' '}
        Die Links aus der Mail gelten weiter.
      </p>
    </div>
  )
}

/**
 * Übersicht der KI-Aufrufe. Jede Person sieht die eigenen Zahlen.
 * Wer in app_admins steht, sieht zusätzlich die Summen aller Nutzer.
 */
export function NutzungPage() {
  const { istAdmin } = useAuth()
  const [eintraege, setEintraege] = useState<KiNutzung[]>([])
  /** Summen aus der Datenbank. null, solange die Funktion dafür fehlt: Dann wird aus den Zeilen gerechnet. */
  const [summen, setSummen] = useState<KiNutzungSumme[] | null>(null)
  const [laedt, setLaedt] = useState(true)
  const [ladeFehler, setLadeFehler] = useState<string | null>(null)

  useEffect(() => {
    let abgebrochen = false
    ladeKiNutzungSummen().then(async (gerechnet) => {
      // Mit den Summen aus der Datenbank reichen die letzten 50 Zeilen für die Liste.
      // Ohne sie (Funktion fehlt noch) laden wir viele Zeilen und rechnen hier.
      const { eintraege: geladen, error } = await ladeKiNutzung(gerechnet.error ? 5000 : 50)
      if (abgebrochen) return
      if (!gerechnet.error) setSummen(gerechnet.summen)
      if (error) {
        setLadeFehler(
          tabelleFehlt(error)
            ? 'Die Erfassung ist noch nicht eingerichtet. Wende dich bitte an den Betreiber.'
            : 'Die Nutzung konnte nicht geladen werden. Bitte die Seite neu laden.',
        )
      } else {
        setEintraege(geladen)
      }
      setLaedt(false)
    })
    return () => {
      abgebrochen = true
    }
  }, [])


  const jeNutzer = useMemo(() => {
    if (summen) {
      return summen
        .map((zeile) => ({
          userId: zeile.user_id,
          email: zeile.email || 'ohne E-Mail',
          aufrufe: zeile.aufrufe,
          tokensEin: zeile.tokens_ein,
          tokensAus: zeile.tokens_aus,
          kosten: zeile.kosten_usd,
        }))
        .sort((a, b) => b.kosten - a.kosten)
    }
    const map = new Map<string, NutzerSumme>()
    for (const zeile of eintraege) {
      const vorhanden = map.get(zeile.user_id)
      if (vorhanden) {
        addiere(vorhanden, zeile)
        if (!vorhanden.email && zeile.email) vorhanden.email = zeile.email
      } else {
        const neu: NutzerSumme = { userId: zeile.user_id, email: zeile.email || 'ohne E-Mail', ...leer() }
        addiere(neu, zeile)
        map.set(zeile.user_id, neu)
      }
    }
    return [...map.values()].sort((a, b) => b.kosten - a.kosten)
  }, [eintraege, summen])

  const gesamt = useMemo(() => {
    const summe = leer()
    for (const nutzer of jeNutzer) {
      summe.aufrufe += nutzer.aufrufe
      summe.tokensEin += nutzer.tokensEin
      summe.tokensAus += nutzer.tokensAus
      summe.kosten += nutzer.kosten
    }
    return summe
  }, [jeNutzer])

  if (laedt) return <Ladehinweis text="Nutzung wird geladen …" />
  if (ladeFehler) {
    return (
      <div className="space-y-8">
        <LadeFehler titel="Die Nutzung konnte nicht geladen werden." text={ladeFehler} />
        {istAdmin && <Zugaenge />}
      </div>
    )
  }

  return (
    <section className="min-w-0 space-y-8 wrap-anywhere">
      <div>
        <h1 className="text-2xl font-semibold">KI-Nutzung</h1>
        <p className="mt-2 max-w-prose leading-relaxed text-gray-700">
          {istAdmin ? 'Du siehst die Aufrufe aller Nutzer.' : 'Hier siehst du deine KI-Aufrufe.'}{' '}
          Die Kosten in US-Dollar sind Schätzungen auf Basis der Listenpreise. Die tatsächliche Rechnung kann abweichen.
        </p>
      </div>

      {istAdmin && <Zugaenge />}

      {gesamt.aufrufe === 0 && !eintraege.length ? (
        <div className="border-t border-tinte/15 pt-5">
          <h2 className="text-lg font-semibold">Noch keine KI-Aufrufe erfasst</h2>
          <p className="mt-2 max-w-prose text-gray-700">Nach dem ersten erfassten Aufruf siehst du hier das verwendete Modell, die verarbeitete Textmenge und die geschätzten Kosten.</p>
        </div>
      ) : (
        <>
          <section className="border-y border-tinte/15 py-5">
            <h2 className="mb-4 text-lg font-semibold">{istAdmin ? 'Alle Nutzer zusammen' : 'Deine Nutzung'}</h2>
            <dl className="grid grid-cols-2 gap-5 md:grid-cols-4">
              {[
                ['Kosten (geschätzt)', geld(gesamt.kosten)],
                ['Aufrufe', zahl(gesamt.aufrufe)],
                ['Tokens Eingabe', zahl(gesamt.tokensEin)],
                ['Tokens Ausgabe', zahl(gesamt.tokensAus)],
              ].map(([label, wert]) => (
                <div key={label}>
                  <dt className="text-sm text-gray-600">{label}</dt>
                  <dd className="mt-1 text-lg font-semibold text-petrol-dunkel md:text-xl">{wert}</dd>
                </div>
              ))}
            </dl>
            {!summen && <p className="mt-3 text-sm text-gray-600">Die Summen berücksichtigen nur die letzten {zahl(eintraege.length)} geladenen Aufrufe.</p>}
          </section>
          {istAdmin && (
            <NutzungsTabelle titel="Je Nutzer" zeilen={jeNutzer} schluessel={zeile => zeile.userId} spalten={[
              { name: 'Person', wert: zeile => zeile.email },
              { name: 'Aufrufe', wert: zeile => zahl(zeile.aufrufe), zahl: true },
              { name: 'Tokens', wert: zeile => zahl(zeile.tokensEin + zeile.tokensAus), zahl: true },
              { name: 'Kosten', wert: zeile => geld(zeile.kosten), zahl: true },
            ]} />
          )}
          <NutzungsTabelle titel={istAdmin ? 'Letzte Aufrufe' : 'Deine letzten Aufrufe'} zeilen={eintraege.slice(0, 50)} schluessel={zeile => zeile.id} spalten={[
            { name: 'Funktion', wert: zeile => pfadName(zeile.pfad) },
            { name: 'Zeitpunkt', wert: zeile => formatiereDatumZeit(zeile.erstellt_am) },
            ...(istAdmin ? [{ name: 'Person', wert: (zeile: KiNutzung) => zeile.email || 'ohne E-Mail' }] : []),
            { name: 'Modell', wert: zeile => zeile.modell },
            { name: 'Tokens', wert: zeile => zahl(zeile.tokens_ein + zeile.tokens_aus), zahl: true },
            { name: 'Kosten', wert: zeile => geld(Number(zeile.kosten_usd) || 0), zahl: true },
          ]} />
        </>
      )}
    </section>
  )
}
