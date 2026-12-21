import { ArrowUpRight, MapPin, Search, Star } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import type { CoachErgebnis } from '../coach/aufruf'
import { giltAlsGesichert } from '../coach/bild'
import { aktualisierePfad, ladeBild, ladeDuStaende, ladeIdeen, speicherHinweis } from '../coach/daten'
import { gruppiereIdeen } from '../coach/ideen'
import { knopf, knopfLeise } from '../coach/klassen'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { formatiereDatum, formatiereDatumZeit, heuteIso } from '../lib/datum'
import { abmelden, ladeJobUrls, PFADE_HINWEIS } from '../lib/supabase'
import { useMaschinenArbeit } from '../maschine/maschine'
import {
  ladeAnzeige,
  ordneTrefferEin,
  schlageBegriffeVor,
  sucheStellen,
  type Anzeige,
  type Einordnung,
  type Naehe,
  QUELLEN,
  type Quelle,
  type QuellenStand,
  type Treffer,
} from '../stellen/aufruf'
import { BEGRIFFE_MAX, ORTE_MAX, UMKREIS_WERTE, ladeSuchRahmen, speichereSuchRahmen } from '../stellen/daten'
import { ladeSuchstand, speichereSuchstand } from '../stellen/suchspeicher'
import { MarkenEingabe } from '../stellen/MarkenEingabe'
import { ladeMerkliste, leereMerkliste, speichereMerkliste, type Merkliste } from '../stellen/merkliste'
import { PortalLinks } from '../stellen/PortalLinks'
import type { Idee } from '../types'
import type { NeuVorgabe } from './NeueBewerbungPage'

/** Wahl „ohne Pfad“: eigene Suchbegriffe, die nur bis zum Neuladen gelten. */
const FREI = 'frei'
/** So viele Abfragen (Suchbegriff × Ort) laufen höchstens in einer Suche. */
const ABFRAGEN_MAX = 12
/** So viele Treffer bewertet die KI höchstens auf einmal. */
const EINORDNEN_MAX = 60

const TAGE_WERTE = [
  { wert: 0, name: 'Alle Anzeigen' },
  { wert: 3, name: 'Letzte 3 Tage' },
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

const QUELLE_NAME: Record<Quelle, string> = { ba: 'Arbeitsagentur', adzuna: 'Adzuna', jooble: 'Jooble', arbeitnow: 'Arbeitnow' }

type Sortierung = 'neu' | 'naehe' | 'entfernung'
type Ansicht = 'treffer' | 'gemerkt'
type Arbeit = null | 'suche' | 'mehr' | 'begriffe' | 'einordnen' | { anzeige: string }
type Meldung = { art: 'erfolg' | 'fehler' | 'hinweis'; text: string } | null

/** Ein Treffer mit den Suchbegriffen, über die er gefunden wurde. */
type Fund = Treffer & { ueber: string[] }

interface SuchAuftrag {
  begriffe: string[]
  orte: string[]
  umkreis: number
  tage: number
  wahl: string
  seite: number
}

/** Was die letzte Suche ergeben hat. Gehört zu einer Auswahl (Pfad oder „ohne Pfad“). */
interface SuchStand {
  wahl: string
  funde: Fund[]
  seite: number
  /** true, wenn mindestens eine Abfrage eine volle Seite geliefert hat. */
  mehr: boolean
  quellen: Record<Quelle, QuellenStand>
  auftrag: SuchAuftrag
  /** Wann gesucht wurde (ISO). Fehlt bei Ständen aus älteren Fassungen. */
  zeit?: string
}

/** Was je Auswahl im Browser aufgehoben wird, damit die Liste einen Wechsel in andere Reiter übersteht. */
interface Aufgehoben {
  stand: SuchStand
  einordnung: Record<string, Einordnung>
}

const meldungKlassen = {
  erfolg: 'bg-green-50 text-green-900',
  fehler: 'bg-red-50 text-red-900',
  hinweis: 'bg-amber-50 text-amber-950',
}

const auswahl = 'min-h-11 max-w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-sm focus:border-petrol focus:outline-none disabled:opacity-50'

function arbeitText(arbeit: Arbeit): string {
  if (arbeit === 'suche' || arbeit === 'mehr') return 'Stellen werden gesucht …'
  if (arbeit === 'begriffe') return 'Suchbegriffe werden überlegt …'
  if (arbeit === 'einordnen') return 'Die besten Treffer werden ausgewählt …'
  if (arbeit) return 'Die Anzeige wird geholt …'
  return ''
}

/** „heute“, „gestern“, „vor 5 Tagen“, danach das Datum. */
function alter(datum: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(datum)) return ''
  const tage = Math.round((Date.now() - Date.parse(datum.slice(0, 10))) / 86_400_000)
  if (tage <= 0) return 'heute'
  if (tage === 1) return 'gestern'
  if (tage <= 30) return `vor ${tage} Tagen`
  return formatiereDatum(datum.slice(0, 10))
}

/** Fasst den Stand mehrerer Abfragen zusammen: Hat eine geantwortet, gilt die Quelle als erreichbar. */
function gemeinsam(staende: QuellenStand[]): QuellenStand {
  if (staende.includes('ok')) return 'ok'
  if (staende.includes('fehler')) return 'fehler'
  return 'aus'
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
  /** Link der Anzeige → id der Bewerbung, die es dazu schon gibt. */
  const [imTracker, setImTracker] = useState<Map<string, string>>(new Map())
  const [merkliste, setMerkliste] = useState<Merkliste>(leereMerkliste())

  const [stand, setStand] = useState<SuchStand | null>(null)
  /** Pfade, für die die App in diesem Seitenaufruf schon von selbst gesucht hat. */
  const selbstGestartet = useRef<Set<string>>(new Set())
  const [einordnung, setEinordnung] = useState<Record<string, Einordnung>>({})
  /** Von der KI als unpassend eingestufte Treffer trotzdem zeigen. */
  const [fernZeigen, setFernZeigen] = useState(false)
  /** Stärken und Grenzen für die Bewertung. Als Ref, weil die erste Suche schon beim Laden startet. */
  const bildRef = useRef<{ staerken: string[]; grenzen: string[] }>({ staerken: [], grenzen: [] })
  const [arbeit, setArbeit] = useState<Arbeit>(null)
  const [meldung, setMeldung] = useState<Meldung>(null)
  const [ansicht, setAnsicht] = useState<Ansicht>('treffer')
  const [sortierung, setSortierung] = useState<Sortierung>('neu')
  const [filterText, setFilterText] = useState('')
  const [ohneTracker, setOhneTracker] = useState(false)
  const [nurHomeoffice, setNurHomeoffice] = useState(false)
  const [nurQuereinstieg, setNurQuereinstieg] = useState(false)
  /** Aufgeklappte Vorschau und die dazu geladenen Anzeigen. */
  const [offen, setOffen] = useState<string | null>(null)
  const [anzeigen, setAnzeigen] = useState<Record<string, Anzeige | { fehler: string }>>({})

  useMaschinenArbeit('stellensuche', arbeit !== null, arbeitText(arbeit))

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
      setMeldung({ art: 'fehler', text: `${ergebnis.titel} ${ergebnis.ursache}` })
      return false
    }
    return true
  }

  /**
   * Fragt für jede Kombination aus Begriff und Ort beide Quellen ab und führt die Treffer zusammen.
   * Bekommt alle Angaben mit, statt sie aus dem Zustand zu lesen: So lässt sich die Suche auch direkt
   * nach dem Laden starten, bevor der Zustand gesetzt ist.
   */
  async function fuehreSucheAus(auftrag: SuchAuftrag, bisher: Fund[] = [], zielPfad?: Idee) {
    const orteOderUeberall = auftrag.orte.length > 0 ? auftrag.orte : ['']
    const alle = auftrag.begriffe.flatMap((was) => orteOderUeberall.map((wo) => ({ was, wo })))
    const abfragen = alle.slice(0, ABFRAGEN_MAX)

    setArbeit(auftrag.seite > 1 ? 'mehr' : 'suche')
    setMeldung(null)
    if (auftrag.seite === 1) {
      setEinordnung({})
      setSortierung(art => art === 'naehe' ? 'neu' : art)
      setFernZeigen(false)
      setOffen(null)
      setAnsicht('treffer')
    }

    const ergebnisse: { was: string; ergebnis: Awaited<ReturnType<typeof sucheStellen>> }[] = []
    // Vier Abfragen gleichzeitig: schnell genug, ohne die Quellen mit einem Schwung zu überfahren.
    for (let i = 0; i < abfragen.length; i += 4) {
      const teil = await Promise.all(
        abfragen.slice(i, i + 4).map(async ({ was, wo }) => ({
          was,
          ergebnis: await sucheStellen({ was, wo, umkreis: auftrag.umkreis, tage: auftrag.tage, seite: auftrag.seite }),
        })),
      )
      ergebnisse.push(...teil)
    }
    setArbeit(null)

    const gelungen = ergebnisse.flatMap(({ was, ergebnis }) => (ergebnis.art === 'ok' ? [{ was, daten: ergebnis.daten }] : []))
    if (gelungen.length === 0) {
      // Keine einzige Antwort: Die erste sagt, woran es liegt (nicht angemeldet, Function fehlt, kein Netz).
      ergebnisOk(ergebnisse[0]!.ergebnis)
      return
    }

    // Dieselbe Stelle kommt oft über mehrere Begriffe, Orte oder Quellen. Sie erscheint nur einmal:
    // Es bleibt die Fassung der Bundesagentur (mit Volltext), sonst die nähere. Orte werden zusammengeführt.
    const nachKennung = new Map<string, Fund>(bisher.map((fund) => [fund.kennung, fund]))
    for (const { was, daten } of gelungen) {
      for (const treffer of daten.treffer) {
        const schon = nachKennung.get(treffer.kennung)
        if (!schon) {
          nachKennung.set(treffer.kennung, { ...treffer, ueber: [was] })
          continue
        }
        const besser =
          (treffer.quelle === 'ba' && schon.quelle !== 'ba') ||
          (treffer.quelle === schon.quelle && (treffer.entfernung ?? 9999) < (schon.entfernung ?? 9999))
        const [bleibt, geht] = besser ? [{ ...treffer, ueber: schon.ueber }, schon] : [schon, treffer]
        const weitereOrte = new Set([...bleibt.weitere_orte, geht.ort, ...geht.weitere_orte].filter((ort) => ort && ort !== bleibt.ort))
        nachKennung.set(treffer.kennung, {
          ...bleibt,
          weitere_orte: [...weitereOrte].slice(0, 6),
          gehalt: bleibt.gehalt || geht.gehalt,
          homeoffice: bleibt.homeoffice || geht.homeoffice,
          quereinstieg: bleibt.quereinstieg || geht.quereinstieg,
          ueber: bleibt.ueber.includes(was) ? bleibt.ueber : [...bleibt.ueber, was],
        })
      }
    }

    const funde = [...nachKennung.values()]
    setStand({
      zeit: new Date().toISOString(),
      wahl: auftrag.wahl,
      funde,
      seite: auftrag.seite,
      mehr: gelungen.some(({ daten }) => daten.weitere),
      quellen: Object.fromEntries(QUELLEN.map((quelle) => [quelle, gemeinsam(gelungen.map(({ daten }) => daten.quellen[quelle]))])) as Record<
        Quelle,
        QuellenStand
      >,
      auftrag,
    })
    if (alle.length > abfragen.length) {
      setMeldung({
        art: 'hinweis',
        text: `Gesucht wurde mit den ersten ${ABFRAGEN_MAX} Kombinationen aus Begriff und Ort. Weniger Begriffe oder Orte geben ein vollständiges Bild.`,
      })
    }

    // Zu einem Pfad wählt die KI gleich die drei besten aus. Ohne Pfad gibt es nichts, woran sie messen könnte.
    const ziel = zielPfad ?? pfade.find((eintrag) => eintrag.id === auftrag.wahl)
    if (ziel) await einordneListe(ziel, funde)
  }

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
          setLaedt(false)
          return
        }
        const gruppen = gruppiereIdeen(ideenErgebnis.ideen)
        const ausCoach = du.staende[0]?.eingabe.ort.trim()
        const startOrte = rahmen.rahmen ? rahmen.rahmen.orte : ausCoach ? [ausCoach] : []
        const startUmkreis = rahmen.rahmen?.umkreis ?? 25
        setPfade(gruppen.pfade)
        setImZielpool(gruppen.erforschen.length - gruppen.pfade.length)
        setOrte(startOrte)
        setUmkreis(startUmkreis)
        setRahmenHinweis(rahmen.tabelleFehlt)
        const gesichert = bild.bild.punkte.filter(giltAlsGesichert)
        bildRef.current = {
          staerken: gesichert.filter((punkt) => punkt.bereich === 'koennen').map((punkt) => punkt.text).slice(0, 12),
          grenzen: gesichert.filter((punkt) => punkt.bereich === 'grenzen').map((punkt) => punkt.text).slice(0, 8),
        }
        setImTracker(new Map(urls.eintraege.map((eintrag) => [eintrag.job_url, eintrag.id])))
        setMerkliste(ladeMerkliste(userId))
        setLaedt(false)

        // Zu einem Pfad läuft die Suche gleich los. Fehlen ihm noch Suchbegriffe, überlegt die KI sie zuerst.
        const gewuenscht = new URLSearchParams(window.location.search).get('pfad')
        const start = gruppen.pfade.find((eintrag) => eintrag.id === gewuenscht) ?? (gewuenscht === FREI ? null : gruppen.pfade[0])
        // Gibt es zu dieser Auswahl noch eine Trefferliste von vorhin, kommt sie zurück. Sonst sucht die App neu.
        if (!stelleWiederHer(start?.id ?? FREI) && start) void starteFuerPfad(start, startOrte, startUmkreis)
      },
    )
    return () => {
      abgebrochen = true
    }
    // Nur beim Öffnen der Seite laden. Die Suche danach stößt die Person selbst an.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  const gewuenscht = parameter.get('pfad')
  const pfad = pfade.find((eintrag) => eintrag.id === gewuenscht) ?? (gewuenscht === FREI ? null : (pfade[0] ?? null))
  const wahl = pfad?.id ?? FREI
  const begriffe = pfad ? pfad.suchbegriffe : freieBegriffe
  const beschaeftigt = arbeit !== null
  // Treffer gehören zu der Auswahl, für die gesucht wurde. Nach einem Wechsel sind sie nicht mehr gültig.
  const aktuell = stand?.wahl === wahl ? stand : null
  const weg = useMemo(() => new Set(merkliste.weg), [merkliste.weg])
  const gemerktNr = useMemo(() => new Set(merkliste.gemerkt.map((eintrag) => eintrag.refnr)), [merkliste.gemerkt])

  function bewerbungZu(treffer: Treffer): string | null {
    return imTracker.get(treffer.url) ?? (treffer.extern ? imTracker.get(treffer.extern) : undefined) ?? null
  }

  const sichtbar = useMemo(() => {
    const basis: Fund[] = ansicht === 'gemerkt' ? merkliste.gemerkt.map((eintrag) => ({ ...eintrag, ueber: [] })) : (aktuell?.funde ?? [])
    const suche = filterText.trim().toLowerCase()
    return basis
      .filter((fund) => ansicht === 'gemerkt' || !weg.has(fund.refnr))
      .filter((fund) => !ohneTracker || !(imTracker.has(fund.url) || (fund.extern && imTracker.has(fund.extern))))
      .filter((fund) => !nurHomeoffice || fund.homeoffice)
      .filter((fund) => !nurQuereinstieg || fund.quereinstieg)
      .filter((fund) => !suche || `${fund.titel} ${fund.arbeitgeber} ${fund.ort}`.toLowerCase().includes(suche))
      // Was die KI als unpassend einstuft, bleibt weg, bis man es ausdrücklich sehen will.
      .filter((fund) => ansicht === 'gemerkt' || fernZeigen || einordnung[fund.refnr]?.naehe !== 'fern')
      .sort((a, b) => {
        if (sortierung === 'naehe') {
          // Die drei Plätze zuerst, dann nach Nähe.
          const platzA = einordnung[a.refnr]?.rang || 9
          const platzB = einordnung[b.refnr]?.rang || 9
          if (platzA !== platzB) return platzA - platzB
          const rangA = einordnung[a.refnr] ? NAEHE_RANG[einordnung[a.refnr]!.naehe] : 1
          const rangB = einordnung[b.refnr] ? NAEHE_RANG[einordnung[b.refnr]!.naehe] : 1
          if (rangA !== rangB) return rangA - rangB
        }
        if (sortierung === 'entfernung') {
          const entfernungA = a.entfernung ?? Number.MAX_SAFE_INTEGER
          const entfernungB = b.entfernung ?? Number.MAX_SAFE_INTEGER
          if (entfernungA !== entfernungB) return entfernungA - entfernungB
        }
        return b.veroeffentlicht.localeCompare(a.veroeffentlicht)
      })
  }, [ansicht, aktuell, merkliste.gemerkt, filterText, weg, ohneTracker, nurHomeoffice, nurQuereinstieg, imTracker, sortierung, einordnung, fernZeigen])

  const bewertet = Object.keys(einordnung).length > 0
  const plaetze = aktuell ? aktuell.funde.filter((fund) => !weg.has(fund.refnr) && (einordnung[fund.refnr]?.rang ?? 0) > 0).length : 0
  const fernAnzahl = aktuell ? aktuell.funde.filter((fund) => !weg.has(fund.refnr) && einordnung[fund.refnr]?.naehe === 'fern').length : 0

  const ausgeblendet = aktuell ? aktuell.funde.filter((fund) => weg.has(fund.refnr)).length : 0

  // ---------- Suchbegriffe und Orte ----------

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

  /**
   * Sucht ohne Klick für einen Pfad: mit seinen Suchbegriffen, und wenn er noch keine hat, mit denen,
   * die die KI aus Titel und Stern ableitet. Je Pfad nur ein Versuch pro Seitenaufruf, damit ein Fehler
   * nicht in einer Schleife endet und kein KI-Aufruf doppelt läuft.
   */
  async function starteFuerPfad(ziel: Idee, mitOrten: string[], mitUmkreis: number) {
    if (selbstGestartet.current.has(ziel.id)) return
    selbstGestartet.current.add(ziel.id)
    let liste = ziel.suchbegriffe
    if (liste.length === 0) {
      setArbeit('begriffe')
      setMeldung(null)
      const ergebnis = await schlageBegriffeVor({
        idee: { titel: ziel.titel, a_satz: ziel.a_satz, stern_satz: ziel.stern_satz },
        bisherige: [],
      })
      setArbeit(null)
      if (!ergebnisOk(ergebnis)) return
      liste = ergebnis.daten.slice(0, BEGRIFFE_MAX)
      if (liste.length === 0) return
      setPfade((alle) => alle.map((eintrag) => (eintrag.id === ziel.id ? { ...eintrag, suchbegriffe: liste } : eintrag)))
      const { error } = await aktualisierePfad(ziel.id, { suchbegriffe: liste })
      if (error) {
        setMeldung({ art: 'fehler', text: speicherHinweis(error, 'Die Suchbegriffe konnten nicht gespeichert werden. Die Suche läuft trotzdem.') })
      }
    }
    void fuehreSucheAus({ begriffe: liste, orte: mitOrten, umkreis: mitUmkreis, tage: 0, wahl: ziel.id, seite: 1 }, [], ziel)
  }

  /**
   * Holt die aufgehobene Trefferliste einer Auswahl zurück, samt Bewertung der KI. true, wenn es eine gab.
   * Dann sucht die App für diese Auswahl nicht noch einmal von selbst.
   */
  function stelleWiederHer(wahlId: string): boolean {
    if (!userId) return false
    const aufgehoben = ladeSuchstand<Aufgehoben>(userId, wahlId)
    if (!aufgehoben?.stand || !Array.isArray(aufgehoben.stand.funde) || aufgehoben.stand.wahl !== wahlId) return false
    const bewertung = aufgehoben.einordnung ?? {}
    setStand(aufgehoben.stand)
    setEinordnung(bewertung)
    setFernZeigen(false)
    setSortierung(Object.keys(bewertung).length ? 'naehe' : 'neu')
    setTage(aufgehoben.stand.auftrag.tage)
    if (wahlId === FREI) setFreieBegriffe(aufgehoben.stand.auftrag.begriffe)
    selbstGestartet.current.add(wahlId)
    return true
  }

  function pfadWaehlen(id: string) {
    setParameter({ pfad: id }, { replace: true })
    if (stand?.wahl === id) return
    if (stelleWiederHer(id)) return
    const ziel = pfade.find((eintrag) => eintrag.id === id)
    // Beim ersten Wechsel auf einen Pfad sucht die App von selbst. Danach bleibt die Trefferliste, bis man neu sucht.
    if (ziel) void starteFuerPfad(ziel, orte, umkreis)
  }

  // Trefferliste und Bewertung aufheben, sobald sich eine von beiden ändert.
  // Nicht während einer laufenden Suche: Da ist die Bewertung schon geleert, die alte Liste aber noch da.
  const suchtGerade = arbeit === 'suche'
  useEffect(() => {
    if (!userId || !stand || suchtGerade) return
    speichereSuchstand<Aufgehoben>(userId, stand.wahl, { stand, einordnung })
  }, [userId, stand, einordnung, suchtGerade])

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
    const neu = ergebnis.daten.filter((begriff) => !begriffe.some((eintrag) => eintrag.toLowerCase() === begriff.toLowerCase()))
    await begriffeSetzen([...begriffe, ...neu])
  }

  async function rahmenSetzen(neueOrte: string[], neuerUmkreis: number) {
    setOrte(neueOrte)
    setUmkreis(neuerUmkreis)
    if (!userId || rahmenHinweis) return
    const { error } = await speichereSuchRahmen(userId, { orte: neueOrte, umkreis: neuerUmkreis })
    if (error) setRahmenHinweis(true)
  }

  // ---------- Suche, Einordnung, Merkliste ----------

  function suchen() {
    if (begriffe.length === 0) {
      setMeldung({ art: 'fehler', text: 'Gib eine Tätigkeit oder Berufsbezeichnung ein.' })
      document.getElementById('such-begriffe')?.focus()
      return
    }
    void fuehreSucheAus({ begriffe, orte, umkreis, tage, wahl, seite: 1 })
  }

  function mehrLaden() {
    if (!aktuell) return
    void fuehreSucheAus({ ...aktuell.auftrag, seite: aktuell.seite + 1 }, aktuell.funde)
  }

  /**
   * Lässt die KI die Treffer gegen den Pfad halten: nah, mittel oder fern, und die drei besten bekommen einen Platz.
   * Läuft nach jeder Suche zu einem Pfad von selbst. Die KI sieht nur Titel, Beruf, Arbeitgeber und Ort.
   */
  async function einordneListe(ziel: Idee, liste: Fund[]) {
    if (liste.length === 0) return
    setArbeit('einordnen')
    const ergebnis = await ordneTrefferEin({
      pfad: { titel: ziel.titel, a_satz: ziel.a_satz, stern_satz: ziel.stern_satz },
      staerken: bildRef.current.staerken,
      grenzen: bildRef.current.grenzen,
      treffer: liste.slice(0, EINORDNEN_MAX).map(({ refnr, titel, beruf, arbeitgeber, ort }) => ({ refnr, titel, beruf, arbeitgeber, ort })),
    })
    setArbeit(null)
    if (!ergebnisOk(ergebnis)) return
    setEinordnung(Object.fromEntries(ergebnis.daten.map((eintrag) => [eintrag.refnr, eintrag])))
    setSortierung('naehe')
  }

  function merklisteSetzen(neu: Merkliste) {
    setMerkliste(neu)
    if (userId) speichereMerkliste(userId, neu)
  }

  function merkenUmschalten(fund: Treffer) {
    const gemerkt = gemerktNr.has(fund.refnr)
      ? merkliste.gemerkt.filter((eintrag) => eintrag.refnr !== fund.refnr)
      : [{ ...fund }, ...merkliste.gemerkt]
    merklisteSetzen({ ...merkliste, gemerkt })
  }

  function ausblenden(fund: Treffer) {
    merklisteSetzen({ gemerkt: merkliste.gemerkt.filter((eintrag) => eintrag.refnr !== fund.refnr), weg: [...merkliste.weg, fund.refnr] })
    if (offen === fund.refnr) setOffen(null)
  }

  // ---------- Vorschau und Übergabe an „Neue Bewerbung“ ----------

  /** Holt den Volltext einer Anzeige der Bundesagentur. Einmal geholt, bleibt er für die Seite im Speicher. */
  async function holeAnzeige(fund: Treffer): Promise<Anzeige | null> {
    const schon = anzeigen[fund.refnr]
    if (schon && !('fehler' in schon)) return schon
    setArbeit({ anzeige: fund.refnr })
    const ergebnis = await ladeAnzeige(fund.refnr)
    setArbeit(null)
    if (ergebnis.art === 'ok') {
      setAnzeigen((alt) => ({ ...alt, [fund.refnr]: ergebnis.daten }))
      return ergebnis.daten
    }
    if (ergebnis.art === 'nicht_angemeldet') {
      void abmelden().then(() => navigate('/login', { replace: true }))
      return null
    }
    const text = ergebnis.art === 'eingabe' ? ergebnis.meldung : `${ergebnis.titel} ${ergebnis.ursache}`
    setAnzeigen((alt) => ({ ...alt, [fund.refnr]: { fehler: text } }))
    return null
  }

  function vorschauUmschalten(fund: Treffer) {
    if (offen === fund.refnr) {
      setOffen(null)
      return
    }
    setOffen(fund.refnr)
    if (fund.quelle === 'ba') void holeAnzeige(fund)
  }

  async function bewerbungVorbereiten(fund: Treffer) {
    const titel = [fund.titel, fund.arbeitgeber].filter(Boolean).join(' · ')
    const selbst: NeuVorgabe = { job_url: fund.extern || fund.url, pfad_id: pfad?.id, titel, text_selbst: true }
    // Andere Quellen liefern nur einen Auszug. Den Volltext fügt die Person selbst ein, der Link geht mit.
    if (fund.quelle !== 'ba') {
      navigate('/neu', { state: selbst })
      return
    }
    const anzeige = await holeAnzeige(fund)
    if (!anzeige) {
      setOffen(fund.refnr)
      return
    }
    if (anzeige.beschreibung.length >= 200) {
      const vorgabe: NeuVorgabe = { job_text: anzeige.beschreibung, job_url: anzeige.url, pfad_id: pfad?.id, titel }
      navigate('/neu', { state: vorgabe })
      return
    }
    navigate('/neu', { state: { ...selbst, job_url: anzeige.extern || anzeige.url } })
  }

  if (laedt) return <Ladehinweis text="Stellensuche wird vorbereitet …" />
  if (ladeFehler) return <LadeFehler titel="Die Pfade konnten nicht geladen werden." text={ladeFehler} />

  const baFehlt = aktuell?.quellen.ba === 'fehler'
  const keineQuelle = aktuell !== null && QUELLEN.every((quelle) => aktuell.quellen[quelle] !== 'ok')
  const hatFilter = !!filterText || ohneTracker || nurHomeoffice || nurQuereinstieg
  const letzteSuche = aktuell?.auftrag
  const geaendert = letzteSuche && (
    letzteSuche.tage !== tage || letzteSuche.umkreis !== umkreis ||
    letzteSuche.begriffe.join('\n') !== begriffe.join('\n') || letzteSuche.orte.join('\n') !== orte.join('\n')
  )
  const zeigtListe = ansicht === 'gemerkt' || aktuell !== null

  return (
    <div className="min-w-0 space-y-7 wrap-anywhere">
      <div>
        <h1 className="font-titel text-2xl font-bold text-petrol-dunkel">Stellensuche</h1>
        <p className="mt-1 text-sm text-gray-600">Vergleiche Stellen, merke dir Favoriten und übernimm eine Anzeige in deine Bewerbung.</p>
      </div>

      {/* ---------- Suchkarte ---------- */}
      <section className="space-y-5 border-t border-tinte/15 pt-5" aria-label="Suche einstellen">
        {pfade.length > 0 && (
          <div>
            <p className="mb-1 text-sm font-medium">Wofür suchst du?</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Pfad wählen">
              {[...pfade.map((eintrag) => ({ id: eintrag.id, name: eintrag.titel, haupt: eintrag.pfad_haupt })), { id: FREI, name: 'Ohne Pfad', haupt: false }].map(
                (eintrag) => (
                  <button
                    key={eintrag.id}
                    type="button"
                    onClick={() => pfadWaehlen(eintrag.id)}
                    aria-pressed={wahl === eintrag.id}
                    disabled={beschaeftigt}
                    className={`min-h-11 max-w-full rounded-md border px-3.5 py-1.5 text-sm font-medium disabled:opacity-50 ${
                      wahl === eintrag.id ? 'border-petrol bg-petrol text-white' : 'border-gray-300 bg-white text-gray-800 hover:border-petrol'
                    }`}
                  >
                    {eintrag.haupt && <Star size={15} className="mr-1 inline" aria-hidden="true" />}
                    {eintrag.name}
                  </button>
                ),
              )}
            </div>
            {pfad?.stern_satz && <p className="mt-2 text-sm text-gray-600">Stern: {pfad.stern_satz}</p>}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <MarkenEingabe
              id="such-begriffe"
              beschriftung="Tätigkeit oder Beruf"
              eintraege={begriffe}
              onAenderung={(neu) => void begriffeSetzen(neu)}
              platzhalter="z. B. Projektleitung"
              max={BEGRIFFE_MAX}
              gesperrt={beschaeftigt}
            />
            <p className="text-sm text-gray-600">
              Mit Enter trennst du mehrere Suchbegriffe.
              {pfad && begriffe.length < BEGRIFFE_MAX && (
                <>
                  {' '}
                  <button type="button" onClick={() => void begriffeVorschlagen()} disabled={beschaeftigt} className="font-medium text-petrol underline disabled:opacity-50">
                    {arbeit === 'begriffe' ? 'Die KI überlegt …' : 'Begriffe vorschlagen lassen'}
                  </button>
                </>
              )}
            </p>
          </div>
          <div className="space-y-1.5">
            <MarkenEingabe
              id="such-orte"
              beschriftung="Ort (optional)"
              eintraege={orte}
              onAenderung={(neu) => void rahmenSetzen(neu, umkreis)}
              platzhalter="Deutschlandweit"
              max={ORTE_MAX}
              gesperrt={beschaeftigt}
            />
            <p className="text-sm text-gray-600">Gib eine Stadt oder „remote“ für Homeoffice ein.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Umkreis</span>
            <select value={umkreis} onChange={(event) => void rahmenSetzen(orte, Number(event.target.value))} className={auswahl} disabled={beschaeftigt || orte.length === 0}>
              {UMKREIS_WERTE.map((wert) => (
                <option key={wert} value={wert}>
                  {wert} km
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Veröffentlicht</span>
            <select value={tage} onChange={(event) => setTage(Number(event.target.value))} className={auswahl} disabled={beschaeftigt}>
              {TAGE_WERTE.map(({ wert, name }) => (
                <option key={wert} value={wert}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={suchen} disabled={beschaeftigt} className={`${knopf} ml-auto inline-flex min-h-11 w-full items-center justify-center gap-2 sm:w-auto`}>
            <Search size={17} aria-hidden="true" />
            {arbeit === 'suche' ? 'Wird gesucht …' : 'Stellen suchen'}
          </button>
        </div>
        {pfade.length === 0 && (
          <p className="text-sm text-gray-600">
            {imZielpool > 0 ? 'Mit einem Pfad kannst du deine Suchbegriffe speichern.' : 'Du suchst noch nach einer beruflichen Richtung?'}{' '}
            <Link to="/coach#pfade" className="font-medium text-petrol underline">Zum Karrierecoach</Link>
          </p>
        )}
        {rahmenHinweis && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">Orte werden noch nicht gespeichert. {PFADE_HINWEIS}</p>}
      </section>

      {meldung && (
        <p role={meldung.art === 'fehler' ? 'alert' : 'status'} className={`rounded-md px-3 py-2 text-sm ${meldungKlassen[meldung.art]}`}>
          {meldung.text}
        </p>
      )}

      {/* ---------- Treffer ---------- */}
      <section className="space-y-3" aria-label="Treffer">
        <h2 className="sr-only">Stellen und Merkliste</h2>
        <div className="flex flex-wrap items-center gap-1 border-b border-gray-200" role="group" aria-label="Ansicht der Stellen">
          {(
            [
              ['treffer', aktuell ? `Treffer (${aktuell.funde.length - ausgeblendet}${aktuell.mehr ? '+' : ''})` : 'Treffer'],
              ['gemerkt', `Gemerkt (${merkliste.gemerkt.length})`],
            ] as const
          ).map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={ansicht === id}
              onClick={() => setAnsicht(id)}
              className={`-mb-px min-h-11 border-b-2 px-3 py-2 text-base font-semibold ${
                ansicht === id ? 'border-petrol text-petrol' : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              {name}
            </button>
          ))}
          {aktuell && ansicht === 'treffer' && (
            <span className="ml-auto flex flex-wrap items-center gap-1.5 py-1 text-xs">
              {aktuell.zeit && <span className="text-gray-500">Stand {formatiereDatumZeit(aktuell.zeit)}</span>}
              {QUELLEN.map((quelle) => (
                <QuellenMarke key={quelle} name={QUELLE_NAME[quelle]} stand={aktuell.quellen[quelle]} />
              ))}
            </span>
          )}
        </div>

        {arbeit === 'suche' && <><p role="status" className="text-sm">Wir suchen nach passenden Stellen …</p><Gerippe /></>}
        {arbeit !== 'suche' && ansicht === 'treffer' && geaendert && (
          <p className="border-l-2 border-orange bg-creme/60 px-3 py-2 text-sm" role="status">
            Die Liste zeigt noch die letzte Suche nach „{letzteSuche.begriffe.join('“, „')}“{letzteSuche.orte.length > 0 && ` in ${letzteSuche.orte.join(', ')}`}.
            Wähle „Stellen suchen“, um deine Änderungen zu übernehmen.
          </p>
        )}

        {arbeit !== 'suche' && ansicht === 'treffer' && !aktuell && (
          <p role="status" className="max-w-prose py-2 text-sm leading-relaxed text-gray-700">
            {arbeit === 'begriffe'
              ? 'Die KI schlägt Suchbegriffe für diesen Pfad vor …'
              : 'Hier erscheinen die Ergebnisse aus mehreren Stellenbörsen. Mit dem Stern merkst du dir eine Anzeige in diesem Browser.'}
          </p>
        )}

        {arbeit !== 'suche' && ansicht === 'treffer' && aktuell && (baFehlt || keineQuelle) && (
          <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-950" role="status">
            <p className="font-medium">
              {keineQuelle ? 'Gerade antwortet keine der Quellen.' : 'Die Jobsuche der Bundesagentur antwortet gerade nicht.'}
            </p>
            <p className="mt-1">
              Das liegt nicht an deiner Eingabe. {keineQuelle ? 'Such solange über die Links unten direkt auf den Portalen' : 'Die Treffer unten stammen aus anderen Quellen'}
              , oder versuch es in ein paar Minuten noch einmal.
            </p>
          </div>
        )}

        {arbeit !== 'suche' && zeigtListe && (
          <>
            {(ansicht === 'gemerkt' ? merkliste.gemerkt.length > 0 : (aktuell?.funde.length ?? 0) > 0) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <label className="min-w-40 flex-1">
                  <span className="sr-only">In den Treffern filtern</span>
                  <input
                    value={filterText}
                    onChange={(event) => setFilterText(event.target.value)}
                    type="search"
                    placeholder="Titel, Firma oder Ort"
                    className={`${auswahl} w-full`}
                  />
                </label>
                <label>
                  <span className="sr-only">Sortieren</span>
                  <select value={sortierung} onChange={(event) => setSortierung(event.target.value as Sortierung)} className={auswahl}>
                    <option value="neu">Neueste zuerst</option>
                    <option value="entfernung">Nächste zuerst</option>
                    {Object.keys(einordnung).length > 0 && <option value="naehe">Nah am Pfad zuerst</option>}
                  </select>
                </label>
                <label className="flex min-h-11 items-center gap-2 text-gray-700">
                  <input type="checkbox" checked={nurHomeoffice} onChange={(event) => setNurHomeoffice(event.target.checked)} className="size-4 accent-petrol" />
                  Homeoffice möglich
                </label>
                <label className="flex min-h-11 items-center gap-2 text-gray-700">
                  <input type="checkbox" checked={nurQuereinstieg} onChange={(event) => setNurQuereinstieg(event.target.checked)} className="size-4 accent-petrol" />
                  Quereinstieg möglich
                </label>
                {imTracker.size > 0 && (
                  <label className="flex min-h-11 items-center gap-2 text-gray-700">
                    <input type="checkbox" checked={ohneTracker} onChange={(event) => setOhneTracker(event.target.checked)} className="size-4 accent-petrol" />
                    Einträge im Tracker ausblenden
                  </label>
                )}
                {pfad && ansicht === 'treffer' && aktuell && (
                  <button
                    type="button"
                    onClick={() => void einordneListe(pfad, aktuell.funde.filter((fund) => !weg.has(fund.refnr)))}
                    disabled={beschaeftigt || aktuell.funde.length === 0}
                    className={knopfLeise}
                  >
                    {arbeit === 'einordnen' ? 'Wird eingeordnet …' : 'Erneut mit Pfad abgleichen'}
                  </button>
                )}
              </div>
            )}

            {arbeit === 'einordnen' && ansicht === 'treffer' && (
              <p role="status" className="text-schimmer text-sm font-medium">
                Die KI vergleicht bis zu {EINORDNEN_MAX} Treffer mit deinem Pfad …
              </p>
            )}

            {bewertet && ansicht === 'treffer' && arbeit !== 'einordnen' && (
              <div className="space-y-1 border-l-2 border-petrol bg-petrol-hell/40 px-4 py-3 text-sm">
                <p className="font-semibold">
                  {plaetze === 0 ? 'Aktuell gibt es keine Empfehlung für diesen Pfad.' :
                    plaetze === 1 ? 'Die KI empfiehlt eine Stelle für deinen Pfad.' : `Die KI empfiehlt ${plaetze} Stellen für deinen Pfad.`}
                </p>
                <p>Die erste Einschätzung basiert auf Titel, Beruf, Arbeitgeber und Ort. Prüfe die Anforderungen in der Anzeige.</p>
                {fernAnzahl > 0 && (
                  <p>
                    {fernAnzahl} {fernAnzahl === 1 ? 'Stelle liegt' : 'Stellen liegen'} laut KI weiter von deinem Pfad entfernt.{' '}
                    <button type="button" aria-pressed={fernZeigen} onClick={() => setFernZeigen(!fernZeigen)} className="font-medium text-petrol underline">
                      {fernZeigen ? 'Wieder ausblenden' : 'Trotzdem zeigen'}
                    </button>
                  </p>
                )}
              </div>
            )}

            {hatFilter && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span role="status">{sichtbar.length} {sichtbar.length === 1 ? 'Stelle' : 'Stellen'} nach Filterung</span>
                <button type="button" className="min-h-10 font-medium text-petrol underline" onClick={() => {
                  setFilterText('')
                  setNurHomeoffice(false)
                  setNurQuereinstieg(false)
                  setOhneTracker(false)
                }}>Alle Filter zurücksetzen</button>
              </div>
            )}

            {sichtbar.length === 0 ? (
              <div className="py-3 text-sm text-gray-700">
                {ansicht === 'gemerkt' && merkliste.gemerkt.length === 0 ? (
                  <p>Deine Merkliste ist leer. Mit dem Stern speicherst du eine Anzeige in diesem Browser.</p>
                ) : hatFilter ? (
                  <p>Keine Stelle passt zu den gewählten Filtern.</p>
                ) : keineQuelle ? (
                  <p>Ohne Antwort der Quellen gibt es hier nichts zu zeigen.</p>
                ) : ausgeblendet > 0 || fernAnzahl > 0 ? (
                  <p>Alle Treffer sind ausgeblendet. Du kannst sie wieder anzeigen lassen.</p>
                ) : (
                  <p>Keine Treffer. Versuche einen allgemeineren Begriff, einen größeren Umkreis oder einen längeren Zeitraum.</p>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-tinte/15 border-y border-tinte/15">
                {sichtbar.map((fund) => (
                  <FundKarte
                    key={fund.refnr}
                    fund={fund}
                    einordnung={ansicht === 'treffer' ? (einordnung[fund.refnr] ?? null) : null}
                    bewerbungId={bewerbungZu(fund)}
                    gemerkt={gemerktNr.has(fund.refnr)}
                    zeigtBegriff={ansicht === 'treffer' && (aktuell?.auftrag.begriffe.length ?? 0) > 1}
                    offen={offen === fund.refnr}
                    anzeige={anzeigen[fund.refnr] ?? null}
                    laedt={typeof arbeit === 'object' && arbeit !== null && arbeit.anzeige === fund.refnr}
                    gesperrt={beschaeftigt}
                    onMerken={() => merkenUmschalten(fund)}
                    onAusblenden={ansicht === 'treffer' ? () => ausblenden(fund) : null}
                    onVorschau={() => vorschauUmschalten(fund)}
                    onBewerben={() => void bewerbungVorbereiten(fund)}
                  />
                ))}
              </ul>
            )}

            {ansicht === 'treffer' && aktuell && (
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                {aktuell.mehr ? (
                  <button type="button" onClick={mehrLaden} disabled={beschaeftigt} className={knopfLeise}>
                    {arbeit === 'mehr' ? 'Wird geladen …' : 'Mehr Treffer laden'}
                  </button>
                ) : (
                  <span />
                )}
                {ausgeblendet > 0 && (
                  <span className="text-gray-600">
                    {ausgeblendet} ausgeblendet.{' '}
                    <button type="button" onClick={() => merklisteSetzen({ ...merkliste, weg: [] })} className="text-petrol underline">
                      Alle wieder zeigen
                    </button>
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </section>

      <PortalLinks begriffe={begriffe} orte={orte} umkreis={umkreis} />

      <details className="border-t border-tinte/15 text-sm text-gray-700">
        <summary className="py-3 font-medium text-petrol-dunkel">Quellen und Speicherung</summary>
        <p className="max-w-prose leading-relaxed">
          Wir durchsuchen die Bundesagentur für Arbeit, Arbeitnow und, wenn eingerichtet, Adzuna und Jooble.
          Pro Suchbegriff und Ort laden wir bis zu 300 Stellen und fassen doppelte Anzeigen zusammen.
          Gehalt, Homeoffice und Quereinstieg stammen aus den Anzeigen.
        </p>
        <p className="mt-2 max-w-prose leading-relaxed">
          Gemerkte und ausgeblendete Stellen bleiben in diesem Browser. Die App verschickt keine Bewerbungen.
        </p>
      </details>
    </div>
  )
}

function QuellenMarke({ name, stand }: { name: string; stand: QuellenStand }) {
  if (stand === 'aus') return null
  return (
    <span className={`rounded px-2 py-0.5 ${stand === 'ok' ? 'bg-green-100 text-green-900' : 'bg-amber-100 text-amber-950'}`}>
      {name}: {stand === 'ok' ? 'durchsucht' : 'antwortet nicht'}
    </span>
  )
}

/** Platzhalter, solange gesucht wird. Zeigt, wo gleich die Treffer stehen. */
function Gerippe() {
  return (
    <ul className="space-y-3" aria-hidden="true">
      {[0, 1, 2, 3].map((nr) => (
        <li key={nr} className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 motion-safe:animate-pulse">
          <div className="h-4 w-2/3 rounded bg-gray-200" />
          <div className="h-3 w-1/3 rounded bg-gray-200" />
          <div className="h-3 w-1/2 rounded bg-gray-100" />
        </li>
      ))}
    </ul>
  )
}

interface KarteProps {
  fund: Fund
  einordnung: Einordnung | null
  bewerbungId: string | null
  gemerkt: boolean
  zeigtBegriff: boolean
  offen: boolean
  anzeige: Anzeige | { fehler: string } | null
  laedt: boolean
  gesperrt: boolean
  onMerken: () => void
  /** null in der Merkliste: Dort entfernt der Stern den Eintrag. */
  onAusblenden: (() => void) | null
  onVorschau: () => void
  onBewerben: () => void
}

function FundKarte({ fund, einordnung, bewerbungId, gemerkt, zeigtBegriff, offen, anzeige, laedt, gesperrt, onMerken, onAusblenden, onVorschau, onBewerben }: KarteProps) {
  const zeile = [
    [fund.plz, fund.ort].filter(Boolean).join(' '),
    fund.entfernung !== null && `${Math.round(fund.entfernung)} km entfernt`,
    alter(fund.veroeffentlicht),
    fund.eintritt && fund.eintritt > heuteIso() && `Start ${formatiereDatum(fund.eintritt)}`,
  ].filter(Boolean)

  return (
    <li className={`relative py-5 ${offen ? 'bg-petrol-hell/25' : ''}`}>
      <button
        type="button"
        onClick={onMerken}
        aria-pressed={gemerkt}
        aria-label={`${fund.titel} merken`}
        title={gemerkt ? 'Von der Merkliste nehmen' : 'Merken'}
        className={`absolute top-3 right-0 inline-flex size-11 items-center justify-center rounded-md hover:bg-creme ${gemerkt ? 'text-amber-900' : 'text-gray-600'}`}
      >
        <Star size={21} fill={gemerkt ? 'var(--color-orange)' : 'none'} aria-hidden="true" />
      </button>
      <div className="min-w-0 space-y-2">
          <div className="pr-12">
            <h3 className="text-lg leading-snug font-semibold text-petrol-dunkel">{fund.titel}</h3>
            <p className="mt-1 text-sm font-medium">{fund.arbeitgeber || 'Arbeitgeber nicht genannt'}</p>
          </div>
          <p className="flex items-start gap-1.5 text-sm text-gray-600">
            {fund.ort && <MapPin size={16} className="mt-0.5 shrink-0" aria-hidden="true" />}
            {[...zeile, QUELLE_NAME[fund.quelle]].filter(Boolean).join(' · ')}
          </p>
          {fund.weitere_orte.length > 0 && <p className="text-sm text-gray-600">Auch in {fund.weitere_orte.join(', ')}</p>}
          <p className="empty:hidden text-sm font-medium text-petrol-dunkel">
            {[fund.gehalt, fund.homeoffice && 'Homeoffice möglich', fund.quereinstieg && 'Quereinstieg möglich'].filter(Boolean).join(' · ')}
          </p>
          {einordnung && (
            <p className="text-sm leading-relaxed text-gray-700">
              {einordnung.rang > 0 && <strong className="mr-2">Platz {einordnung.rang}</strong>}
              <span className={`mr-2 rounded px-2 py-0.5 font-medium ${NAEHE_TEXT[einordnung.naehe].klassen}`}>{NAEHE_TEXT[einordnung.naehe].name}</span>
              {einordnung.grund}
            </p>
          )}
          {zeigtBegriff && fund.ueber.length > 0 && <p className="text-sm text-gray-600">Gefunden über „{fund.ueber.join('“, „')}“</p>}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-sm">
            {bewerbungId ? (
              <Link to={`/bewerbung/${bewerbungId}`} className="rounded-md bg-petrol-hell px-3 py-1.5 font-medium text-petrol-dunkel">
                Im Tracker öffnen
              </Link>
            ) : (
              <button type="button" onClick={onBewerben} disabled={gesperrt} className={knopf}>
                {laedt && !offen ? 'Anzeige wird geholt …' : 'Bewerbung vorbereiten'}
              </button>
            )}
            <button type="button" onClick={onVorschau} disabled={gesperrt && !offen} aria-expanded={offen} className="font-medium text-petrol underline">
              {offen ? 'Vorschau schließen' : 'Vorschau'}
            </button>
            <a href={fund.url} target="_blank" rel="noopener noreferrer" className="font-medium text-petrol underline">
              Anzeige öffnen <ArrowUpRight size={15} className="inline" aria-hidden="true" />
            </a>
            {onAusblenden && (
              <button type="button" onClick={onAusblenden} className="min-h-11 text-gray-600 underline hover:text-gray-800 sm:ml-auto">
                Ausblenden
              </button>
            )}
          </div>

          {offen && (
            <div className="mt-3 border-l-2 border-petrol bg-white p-4 leading-relaxed">
              {fund.quelle !== 'ba' ? (
                <>
                  <p className="whitespace-pre-wrap text-gray-800">{fund.kurz || 'Zu dieser Anzeige gibt es hier nur den Titel.'}</p>
                  <p className="mt-2 text-sm text-gray-600">Auszug. Den ganzen Text zeigt die Quelle unter „Anzeige öffnen“.</p>
                </>
              ) : laedt || !anzeige ? (
                <p className="text-gray-600">Die Anzeige wird geholt …</p>
              ) : 'fehler' in anzeige ? (
                <p role="alert" className="text-red-800">{anzeige.fehler}</p>
              ) : anzeige.beschreibung ? (
                <p tabIndex={0} className="max-h-96 max-w-prose overflow-y-auto whitespace-pre-wrap text-gray-800">{anzeige.beschreibung}</p>
              ) : (
                <p className="text-gray-700">
                  Der Text dieser Anzeige liegt nur beim Arbeitgeber.{' '}
                  <a href={anzeige.extern || anzeige.url} target="_blank" rel="noopener noreferrer" className="font-medium text-petrol underline">
                    Dort öffnen ↗
                  </a>
                </p>
              )}
            </div>
          )}
      </div>
    </li>
  )
}
