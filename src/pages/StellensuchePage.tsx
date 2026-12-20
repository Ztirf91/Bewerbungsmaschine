import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import type { CoachErgebnis } from '../coach/aufruf'
import { giltAlsGesichert } from '../coach/bild'
import { aktualisierePfad, ladeBild, ladeDuStaende, ladeIdeen, speicherHinweis } from '../coach/daten'
import { gruppiereIdeen } from '../coach/ideen'
import { feld, knopf, knopfLeise } from '../coach/klassen'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { formatiereDatum } from '../lib/datum'
import { abmelden, ladeJobUrls, PFADE_HINWEIS } from '../lib/supabase'
import { useMaschinenArbeit } from '../maschine/maschine'
import {
  ladeAnzeige,
  ordneTrefferEin,
  schlageBegriffeVor,
  sucheStellen,
  type Einordnung,
  type Naehe,
  type Treffer,
} from '../stellen/aufruf'
import { BEGRIFFE_MAX, ORTE_MAX, UMKREIS_WERTE, ladeSuchRahmen, speichereSuchRahmen } from '../stellen/daten'
import type { Idee } from '../types'
import type { NeuVorgabe } from './NeueBewerbungPage'

/** Wahl „ohne Pfad“: eigene Suchbegriffe, die nur bis zum Neuladen gelten. */
const FREI = 'frei'
/** So viele Abfragen (Suchbegriff × Ort) laufen höchstens in einer Suche. */
const ABFRAGEN_MAX = 12

const TAGE_WERTE = [
  { wert: 0, name: 'Alle Anzeigen' },
  { wert: 7, name: 'Letzte 7 Tage' },
  { wert: 14, name: 'Letzte 14 Tage' },
  { wert: 30, name: 'Letzte 30 Tage' },
]

const NAEHE_TEXT: Record<Naehe, { name: string; klassen: string }> = {
  nah: { name: 'nah am Pfad', klassen: 'bg-green-100 text-green-900' },
  mittel: { name: 'könnte passen', klassen: 'bg-amber-100 text-amber-950' },
  fern: { name: 'eher fern', klassen: 'bg-gray-100 text-gray-700' },
}
const NAEHE_RANG: Record<Naehe, number> = { nah: 0, mittel: 1, fern: 2 }

/** Ein Treffer mit den Suchbegriffen, über die er gefunden wurde. */
type Fund = Treffer & { ueber: string[] }

type Arbeit = null | 'suche' | 'begriffe' | 'einordnen' | { anzeige: string }
type Meldung = { art: 'erfolg' | 'fehler' | 'hinweis'; text: string } | null

const meldungKlassen = {
  erfolg: 'bg-green-50 text-green-900',
  fehler: 'bg-red-50 text-red-900',
  hinweis: 'bg-amber-50 text-amber-950',
}

function arbeitText(arbeit: Arbeit): string {
  if (arbeit === 'suche') return 'Die Jobsuche wird abgefragt …'
  if (arbeit === 'begriffe') return 'Suchbegriffe werden überlegt …'
  if (arbeit === 'einordnen') return 'Treffer werden eingeordnet …'
  if (arbeit) return 'Die Anzeige wird geholt …'
  return ''
}

function gleich(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function StellensuchePage() {
  const { session } = useAuth()
  const userId = session?.user.id
  const navigate = useNavigate()
  const [parameter, setParameter] = useSearchParams()

  const [laedt, setLaedt] = useState(true)
  const [ladeFehler, setLadeFehler] = useState<string | null>(null)
  const [pfade, setPfade] = useState<Idee[]>([])
  const [imZielpool, setImZielpool] = useState(0)
  const [freieBegriffe, setFreieBegriffe] = useState<string[]>([])
  const [orte, setOrte] = useState<string[]>([])
  const [umkreis, setUmkreis] = useState(25)
  const [tage, setTage] = useState(0)
  const [rahmenHinweis, setRahmenHinweis] = useState(false)
  const [staerken, setStaerken] = useState<string[]>([])
  const [grenzen, setGrenzen] = useState<string[]>([])
  /** Link der Anzeige → id der Bewerbung, die es dazu schon gibt. */
  const [imTracker, setImTracker] = useState<Map<string, string>>(new Map())

  const [begriffEingabe, setBegriffEingabe] = useState('')
  const [ortEingabe, setOrtEingabe] = useState('')
  const [funde, setFunde] = useState<Fund[] | null>(null)
  const [gesuchtFuer, setGesuchtFuer] = useState<string | null>(null)
  const [einordnung, setEinordnung] = useState<Record<string, Einordnung>>({})
  const [arbeit, setArbeit] = useState<Arbeit>(null)
  const [meldung, setMeldung] = useState<Meldung>(null)

  useMaschinenArbeit('stellensuche', arbeit !== null, arbeitText(arbeit))

  useEffect(() => {
    if (!userId) return
    let abgebrochen = false
    Promise.all([ladeIdeen(userId), ladeDuStaende(userId), ladeSuchRahmen(userId), ladeBild(userId), ladeJobUrls()]).then(
      ([ideenErgebnis, du, rahmen, bild, urls]) => {
        if (abgebrochen) return
        const fehler = ideenErgebnis.error ?? du.error
        if (fehler) {
          setLadeFehler(
            speicherHinweis(
              fehler,
              'Die Pfade konnten nicht geladen werden. Vermutlich ist die Internetverbindung unterbrochen. Im Karrierecoach ist nichts verloren.',
            ),
          )
        } else {
          const gruppen = gruppiereIdeen(ideenErgebnis.ideen)
          setPfade(gruppen.pfade)
          setImZielpool(gruppen.erforschen.length - gruppen.pfade.length)
          const ausCoach = du.staende[0]?.eingabe.ort.trim()
          if (rahmen.rahmen) {
            setOrte(rahmen.rahmen.orte)
            setUmkreis(rahmen.rahmen.umkreis)
          } else if (ausCoach) {
            setOrte([ausCoach])
          }
          setRahmenHinweis(rahmen.tabelleFehlt)
          const gesichert = bild.bild.punkte.filter(giltAlsGesichert)
          setStaerken(gesichert.filter((punkt) => punkt.bereich === 'koennen').map((punkt) => punkt.text).slice(0, 12))
          setGrenzen(gesichert.filter((punkt) => punkt.bereich === 'grenzen').map((punkt) => punkt.text).slice(0, 8))
          setImTracker(new Map(urls.eintraege.map((eintrag) => [eintrag.job_url, eintrag.id])))
        }
        setLaedt(false)
      },
    )
    return () => {
      abgebrochen = true
    }
  }, [userId])

  const gewuenscht = parameter.get('pfad')
  const pfad = pfade.find((eintrag) => eintrag.id === gewuenscht) ?? (gewuenscht === FREI ? null : (pfade[0] ?? null))
  const wahl = pfad?.id ?? FREI
  const begriffe = pfad ? pfad.suchbegriffe : freieBegriffe
  const beschaeftigt = arbeit !== null
  // Treffer gehören zu der Auswahl, für die gesucht wurde. Nach einem Wechsel sind sie nicht mehr gültig.
  const sichtbareFunde = gesuchtFuer === wahl ? funde : null

  const sortiert = useMemo(() => {
    if (!sichtbareFunde) return []
    return [...sichtbareFunde].sort((a, b) => {
      const rangA = einordnung[a.refnr] ? NAEHE_RANG[einordnung[a.refnr]!.naehe] : 1
      const rangB = einordnung[b.refnr] ? NAEHE_RANG[einordnung[b.refnr]!.naehe] : 1
      if (rangA !== rangB) return rangA - rangB
      return b.veroeffentlicht.localeCompare(a.veroeffentlicht)
    })
  }, [sichtbareFunde, einordnung])

  /** Gemeinsame Behandlung der Fälle ohne Ergebnis. true = weitermachen. */
  function ergebnisOk<T>(ergebnis: CoachErgebnis<T>): ergebnis is { art: 'ok'; daten: T } {
    if (ergebnis.art === 'nicht_angemeldet') {
      void abmelden().then(() => navigate('/login', { replace: true }))
      return false
    }
    if (ergebnis.art === 'eingabe') {
      setMeldung({ art: 'fehler', text: ergebnis.meldung })
      return false
    }
    if (ergebnis.art === 'fehler') {
      setMeldung({ art: 'fehler', text: `${ergebnis.titel} ${ergebnis.ursache} ${ergebnis.tipp}` })
      return false
    }
    return true
  }

  // ---------- Suchbegriffe ----------

  async function begriffeSetzen(neu: string[]) {
    const liste = neu.slice(0, BEGRIFFE_MAX)
    if (!pfad) {
      setFreieBegriffe(liste)
      return
    }
    // Erst anzeigen, dann speichern. Scheitert das Speichern, gilt wieder der alte Stand.
    const vorher = pfad.suchbegriffe
    setPfade((alle) => alle.map((eintrag) => (eintrag.id === pfad.id ? { ...eintrag, suchbegriffe: liste } : eintrag)))
    const { error } = await aktualisierePfad(pfad.id, { suchbegriffe: liste })
    if (error) {
      setPfade((alle) => alle.map((eintrag) => (eintrag.id === pfad.id ? { ...eintrag, suchbegriffe: vorher } : eintrag)))
      setMeldung({ art: 'fehler', text: speicherHinweis(error, 'Die Suchbegriffe konnten nicht gespeichert werden. Bitte noch einmal versuchen.') })
    }
  }

  function begriffHinzufuegen(event: FormEvent) {
    event.preventDefault()
    const begriff = begriffEingabe.trim().slice(0, 60)
    if (!begriff) return
    setBegriffEingabe('')
    if (begriffe.some((eintrag) => gleich(eintrag, begriff))) return
    void begriffeSetzen([...begriffe, begriff])
  }

  async function begriffeVorschlagen() {
    if (!pfad) return
    setArbeit('begriffe')
    setMeldung(null)
    const ergebnis = await schlageBegriffeVor({
      idee: { titel: pfad.titel, a_satz: pfad.a_satz, stern_satz: pfad.stern_satz },
      bisherige: begriffe,
    })
    setArbeit(null)
    if (!ergebnisOk(ergebnis)) return
    const neu = ergebnis.daten.filter((begriff) => !begriffe.some((eintrag) => gleich(eintrag, begriff)))
    await begriffeSetzen([...begriffe, ...neu])
    setMeldung({ art: 'erfolg', text: 'Vorschläge sind da. Streich, was nicht passt.' })
  }

  // ---------- Orte ----------

  async function rahmenSetzen(neueOrte: string[], neuerUmkreis: number) {
    setOrte(neueOrte)
    setUmkreis(neuerUmkreis)
    if (!userId || rahmenHinweis) return
    const { error } = await speichereSuchRahmen(userId, { orte: neueOrte, umkreis: neuerUmkreis })
    if (error) setRahmenHinweis(true)
  }

  function ortHinzufuegen(event: FormEvent) {
    event.preventDefault()
    const ort = ortEingabe.trim().slice(0, 80)
    if (!ort) return
    setOrtEingabe('')
    if (orte.some((eintrag) => gleich(eintrag, ort)) || orte.length >= ORTE_MAX) return
    void rahmenSetzen([...orte, ort], umkreis)
  }

  // ---------- Suche ----------

  async function suchen() {
    if (begriffe.length === 0) {
      setMeldung({ art: 'fehler', text: 'Für die Suche braucht es mindestens einen Suchbegriff.' })
      return
    }
    const orteOderUeberall = orte.length > 0 ? orte : ['']
    const alle = begriffe.flatMap((was) => orteOderUeberall.map((wo) => ({ was, wo })))
    const abfragen = alle.slice(0, ABFRAGEN_MAX)

    setArbeit('suche')
    setMeldung(null)
    setEinordnung({})
    const ergebnisse: { was: string; ergebnis: Awaited<ReturnType<typeof sucheStellen>> }[] = []
    // Vier Abfragen gleichzeitig: schnell genug, ohne die Jobsuche mit einem Schwung zu überfahren.
    for (let i = 0; i < abfragen.length; i += 4) {
      const teil = await Promise.all(
        abfragen.slice(i, i + 4).map(async ({ was, wo }) => ({ was, ergebnis: await sucheStellen({ was, wo, umkreis, tage }) })),
      )
      ergebnisse.push(...teil)
    }
    setArbeit(null)

    const gelungen = ergebnisse.filter((eintrag) => eintrag.ergebnis.art === 'ok')
    if (gelungen.length === 0) {
      // Alle gescheitert: Die erste Antwort sagt, woran es liegt.
      ergebnisOk(ergebnisse[0]!.ergebnis)
      return
    }

    const nachRefnr = new Map<string, Fund>()
    for (const { was, ergebnis } of gelungen) {
      if (ergebnis.art !== 'ok') continue
      for (const treffer of ergebnis.daten.treffer) {
        const schon = nachRefnr.get(treffer.refnr)
        if (schon) {
          if (!schon.ueber.includes(was)) schon.ueber.push(was)
        } else {
          nachRefnr.set(treffer.refnr, { ...treffer, ueber: [was] })
        }
      }
    }
    setFunde([...nachRefnr.values()])
    setGesuchtFuer(wahl)

    const hinweise: string[] = []
    if (gelungen.length < ergebnisse.length) hinweise.push('Ein Teil der Abfragen ist gescheitert. Die Liste ist unvollständig.')
    if (alle.length > abfragen.length) {
      hinweise.push(`Gesucht wurde nur mit den ersten ${ABFRAGEN_MAX} Kombinationen aus Begriff und Ort. Weniger Begriffe oder Orte geben ein vollständiges Bild.`)
    }
    if (hinweise.length > 0) setMeldung({ art: 'hinweis', text: hinweise.join(' ') })
  }

  async function einordnen() {
    if (!pfad || sortiert.length === 0) return
    setArbeit('einordnen')
    setMeldung(null)
    const ergebnis = await ordneTrefferEin({
      pfad: { titel: pfad.titel, a_satz: pfad.a_satz, stern_satz: pfad.stern_satz },
      staerken,
      grenzen,
      treffer: sortiert.slice(0, 40).map(({ refnr, titel, beruf, arbeitgeber, ort }) => ({ refnr, titel, beruf, arbeitgeber, ort })),
    })
    setArbeit(null)
    if (!ergebnisOk(ergebnis)) return
    setEinordnung(Object.fromEntries(ergebnis.daten.map((eintrag) => [eintrag.refnr, eintrag])))
  }

  async function bewerbungVorbereiten(fund: Fund) {
    setArbeit({ anzeige: fund.refnr })
    setMeldung(null)
    const ergebnis = await ladeAnzeige(fund.refnr)
    setArbeit(null)
    if (!ergebnisOk(ergebnis)) return
    const anzeige = ergebnis.daten
    const titel = [fund.titel, fund.arbeitgeber].filter(Boolean).join(' · ')
    if (anzeige.beschreibung.length >= 200) {
      const vorgabe: NeuVorgabe = { job_text: anzeige.beschreibung, job_url: anzeige.url, pfad_id: pfad?.id, titel }
      navigate('/neu', { state: vorgabe })
      return
    }
    // Manche Anzeigen liegen nur beim Arbeitgeber. Dann geht der Link mit, den Text holt „Neue Bewerbung“.
    if (anzeige.extern) {
      const vorgabe: NeuVorgabe = { job_url: anzeige.extern, pfad_id: pfad?.id, titel }
      navigate('/neu', { state: vorgabe })
      return
    }
    setMeldung({
      art: 'hinweis',
      text: 'Zu dieser Anzeige liefert die Jobsuche keinen Text. Öffne die Anzeige, kopier den Text und füg ihn unter „Neue Bewerbung“ ein.',
    })
  }

  if (laedt) return <Ladehinweis text="Pfade werden geladen …" />
  if (ladeFehler) return <LadeFehler titel="Die Pfade konnten nicht geladen werden." text={ladeFehler} />

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Stellensuche</h1>
        <p className="mt-1 text-sm text-gray-600">
          Gesucht wird je Pfad, mit deinen Suchbegriffen und Orten, in der Jobsuche der Bundesagentur für Arbeit. Das ist
          die größte offene Quelle, aber nicht der ganze Markt: Viele Stellen stehen nur auf Firmenseiten oder anderen
          Portalen. Eine Anzeige von dort fügst du unter{' '}
          <Link to="/neu" className="text-petrol underline">
            Neue Bewerbung
          </Link>{' '}
          selbst ein.
        </p>
      </div>

      {meldung && (
        <p role={meldung.art === 'fehler' ? 'alert' : 'status'} className={`rounded-md px-3 py-2 text-sm ${meldungKlassen[meldung.art]}`}>
          {meldung.text}
        </p>
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Wofür suchst du?</h2>
        {pfade.length === 0 && (
          <div className="rounded-lg border border-dashed border-gray-300 bg-white p-4 text-sm">
            <p className="font-medium">Noch kein Pfad festgelegt.</p>
            <p className="mt-1 text-gray-600">
              {imZielpool > 0
                ? 'Im Zielpool liegt schon etwas. Leg im Karrierecoach fest, womit du ernst machst, dann merkt sich die Suche Begriffe und Ergebnisse je Pfad.'
                : 'Im Karrierecoach findest du Richtungen und legst dich auf bis zu drei Pfade fest. Bis dahin kannst du hier frei suchen.'}
            </p>
            <Link to="/coach#pfade" className="mt-2 inline-block font-medium text-petrol underline">
              Zum Karrierecoach
            </Link>
          </div>
        )}
        {pfade.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Pfad wählen">
            {[...pfade.map((eintrag) => ({ id: eintrag.id, name: eintrag.titel, haupt: eintrag.pfad_haupt })), { id: FREI, name: 'Ohne Pfad suchen', haupt: false }].map(
              (eintrag) => (
                <button
                  key={eintrag.id}
                  type="button"
                  onClick={() => setParameter({ pfad: eintrag.id }, { replace: true })}
                  aria-pressed={wahl === eintrag.id}
                  disabled={beschaeftigt}
                  className={`max-w-full rounded-md border px-3 py-2 text-left text-sm disabled:opacity-50 ${
                    wahl === eintrag.id ? 'border-petrol bg-petrol/10' : 'border-gray-200 bg-white hover:bg-gray-50'
                  }`}
                >
                  {eintrag.haupt && <span className="block text-xs font-medium text-petrol">Hauptpfad</span>}
                  <span className="font-medium">{eintrag.name}</span>
                </button>
              ),
            )}
          </div>
        )}
        {pfad?.stern_satz && (
          <p className="text-sm text-gray-700">
            <span className="font-medium">Stern. </span>
            {pfad.stern_satz}
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Suchbegriffe</h2>
        <p className="text-sm text-gray-600">
          Berufsbezeichnungen, wie sie im Titel einer Anzeige stehen. Dieselbe Arbeit heißt oft unterschiedlich, deshalb
          lohnen sich zwei bis vier Begriffe. {pfad ? 'Sie bleiben am Pfad gespeichert.' : 'Ohne Pfad gelten sie bis zum Neuladen der Seite.'}
        </p>
        <Marken
          eintraege={begriffe}
          leer="Noch kein Suchbegriff."
          onEntfernen={(begriff) => void begriffeSetzen(begriffe.filter((eintrag) => eintrag !== begriff))}
          gesperrt={beschaeftigt}
        />
        <form className="flex flex-wrap gap-2" onSubmit={begriffHinzufuegen}>
          <label className="min-w-[12rem] flex-1">
            <span className="sr-only">Suchbegriff</span>
            <input
              value={begriffEingabe}
              onChange={(event) => setBegriffEingabe(event.target.value)}
              placeholder="z. B. Projektmanager oder Lagerlogistik"
              className={feld}
              disabled={begriffe.length >= BEGRIFFE_MAX}
            />
          </label>
          <button type="submit" className={knopfLeise} disabled={beschaeftigt || begriffe.length >= BEGRIFFE_MAX}>
            Begriff hinzufügen
          </button>
          {pfad && (
            <button
              type="button"
              onClick={() => void begriffeVorschlagen()}
              className={knopfLeise}
              disabled={beschaeftigt || begriffe.length >= BEGRIFFE_MAX}
            >
              {arbeit === 'begriffe' ? 'Die KI überlegt …' : 'Begriffe vorschlagen lassen'}
            </button>
          )}
        </form>
        {begriffe.length >= BEGRIFFE_MAX && <p className="text-xs text-gray-500">Mehr als {BEGRIFFE_MAX} Begriffe machen die Liste unübersichtlich.</p>}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Orte</h2>
        <p className="text-sm text-gray-600">
          Bis zu {ORTE_MAX} Orte. „remote“ sucht nach Stellen mit Homeoffice. Ohne Ort wird deutschlandweit gesucht.
        </p>
        {rahmenHinweis && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">Orte werden noch nicht gespeichert. {PFADE_HINWEIS}</p>}
        <Marken
          eintraege={orte}
          leer="Kein Ort. Gesucht wird deutschlandweit."
          onEntfernen={(ort) => void rahmenSetzen(orte.filter((eintrag) => eintrag !== ort), umkreis)}
          gesperrt={beschaeftigt}
        />
        <form className="flex flex-wrap items-end gap-2" onSubmit={ortHinzufuegen}>
          <label className="min-w-[12rem] flex-1">
            <span className="sr-only">Ort</span>
            <input
              value={ortEingabe}
              onChange={(event) => setOrtEingabe(event.target.value)}
              placeholder="z. B. Jena oder remote"
              className={feld}
              disabled={orte.length >= ORTE_MAX}
            />
          </label>
          <button type="submit" className={knopfLeise} disabled={beschaeftigt || orte.length >= ORTE_MAX}>
            Ort hinzufügen
          </button>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Umkreis</span>
            <select value={umkreis} onChange={(event) => void rahmenSetzen(orte, Number(event.target.value))} className={feld} disabled={beschaeftigt}>
              {UMKREIS_WERTE.map((wert) => (
                <option key={wert} value={wert}>
                  {wert} km
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Zeitraum</span>
            <select value={tage} onChange={(event) => setTage(Number(event.target.value))} className={feld} disabled={beschaeftigt}>
              {TAGE_WERTE.map(({ wert, name }) => (
                <option key={wert} value={wert}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </form>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void suchen()} disabled={beschaeftigt || begriffe.length === 0} className={knopf}>
            {arbeit === 'suche' ? 'Wird gesucht …' : 'Stellen suchen'}
          </button>
          {pfad && sortiert.length > 0 && (
            <button type="button" onClick={() => void einordnen()} disabled={beschaeftigt} className={knopfLeise}>
              {arbeit === 'einordnen' ? 'Wird eingeordnet …' : 'Treffer nach Nähe zum Pfad ordnen'}
            </button>
          )}
        </div>

        {sichtbareFunde && (
          <>
            <h2 className="text-xl font-semibold">
              {sortiert.length === 0 ? 'Keine Treffer' : `${sortiert.length} Treffer`}
            </h2>
            {sortiert.length === 0 ? (
              <p className="text-sm text-gray-600">
                Mit diesen Begriffen und Orten gibt es gerade nichts. Versuch einen allgemeineren Begriff, einen größeren
                Umkreis oder einen längeren Zeitraum. Null Treffer bei mehreren vernünftigen Begriffen sind auch eine
                Information über den Pfad.
              </p>
            ) : (
              <>
                {Object.keys(einordnung).length > 0 && (
                  <p className="text-xs text-gray-500">
                    Die Einordnung stützt sich nur auf Titel, Arbeitgeber und Ort. Den Anzeigentext hat die KI nicht gelesen.
                  </p>
                )}
                <ul className="space-y-3">
                  {sortiert.map((fund) => (
                    <FundKarte
                      key={fund.refnr}
                      fund={fund}
                      einordnung={einordnung[fund.refnr] ?? null}
                      bewerbungId={imTracker.get(fund.url) ?? (fund.extern ? imTracker.get(fund.extern) : undefined) ?? null}
                      mehrereBegriffe={begriffe.length > 1}
                      onVorbereiten={() => void bewerbungVorbereiten(fund)}
                      laedt={typeof arbeit === 'object' && arbeit !== null && arbeit.anzeige === fund.refnr}
                      gesperrt={beschaeftigt}
                    />
                  ))}
                </ul>
                <p className="text-xs text-gray-500">
                  Quelle: Jobsuche der Bundesagentur für Arbeit. Je Suchbegriff und Ort die ersten 25 Anzeigen. Die App
                  bewirbt sich nirgends selbst.
                </p>
              </>
            )}
          </>
        )}
      </section>
    </div>
  )
}

function Marken({
  eintraege,
  leer,
  onEntfernen,
  gesperrt,
}: {
  eintraege: string[]
  leer: string
  onEntfernen: (eintrag: string) => void
  gesperrt: boolean
}) {
  if (eintraege.length === 0) return <p className="text-sm text-gray-500">{leer}</p>
  return (
    <ul className="flex flex-wrap gap-2">
      {eintraege.map((eintrag) => (
        <li key={eintrag} className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1 text-sm">
          <span>{eintrag}</span>
          <button
            type="button"
            onClick={() => onEntfernen(eintrag)}
            disabled={gesperrt}
            className="text-gray-500 hover:text-gray-900 disabled:opacity-50"
            aria-label={`${eintrag} entfernen`}
          >
            Entfernen
          </button>
        </li>
      ))}
    </ul>
  )
}

function FundKarte({
  fund,
  einordnung,
  bewerbungId,
  mehrereBegriffe,
  onVorbereiten,
  laedt,
  gesperrt,
}: {
  fund: Fund
  einordnung: Einordnung | null
  bewerbungId: string | null
  mehrereBegriffe: boolean
  onVorbereiten: () => void
  laedt: boolean
  gesperrt: boolean
}) {
  const ort = [fund.ort, fund.entfernung !== null && fund.entfernung > 0 ? `${Math.round(fund.entfernung)} km entfernt` : '']
    .filter(Boolean)
    .join(' · ')
  return (
    <li className="space-y-2 rounded-lg border border-gray-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold break-words">{fund.titel}</h3>
          <p className="text-gray-700">{fund.arbeitgeber || 'Arbeitgeber nicht genannt'}</p>
        </div>
        {einordnung && (
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${NAEHE_TEXT[einordnung.naehe].klassen}`}>
            {NAEHE_TEXT[einordnung.naehe].name}
          </span>
        )}
      </div>
      <p className="text-gray-600">
        {[ort, fund.veroeffentlicht && `veröffentlicht ${formatiereDatum(fund.veroeffentlicht)}`, mehrereBegriffe && `gefunden über „${fund.ueber.join('“, „')}“`]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {einordnung?.grund && <p className="text-gray-700">{einordnung.grund}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <a href={fund.url} target="_blank" rel="noopener noreferrer" className="font-medium text-petrol underline">
          Anzeige ansehen
        </a>
        {bewerbungId ? (
          <Link to={`/bewerbung/${bewerbungId}`} className="font-medium text-petrol underline">
            Schon im Tracker
          </Link>
        ) : (
          <button type="button" onClick={onVorbereiten} disabled={gesperrt} className={knopfLeise}>
            {laedt ? 'Anzeige wird geholt …' : 'Bewerbung vorbereiten'}
          </button>
        )}
      </div>
    </li>
  )
}
