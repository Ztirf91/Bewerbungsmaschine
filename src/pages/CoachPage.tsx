import { useEffect, useState, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { BildVonDir } from '../coach/BildVonDir'
import { CoachGespraech } from '../coach/CoachGespraech'
import { DuAbschnitt } from '../coach/DuAbschnitt'
import { ErfahrungAbschnitt } from '../coach/ErfahrungAbschnitt'
import { STUFEN, naechsterSchritt } from '../coach/naechsterSchritt'
import { Sternkarte } from '../coach/Sternkarte'
import { WeltAbschnitt } from '../coach/WeltAbschnitt'
import { WeltKarteAnsicht } from '../coach/WeltKarteAnsicht'
import { Kreislauf } from '../coach/Kreislauf'
import { kreislaufStand } from '../coach/kreislaufStand'
import { PfadeAbschnitt } from '../coach/PfadeAbschnitt'
import { Rangfolge } from '../coach/Rangfolge'
import { pruefGrund, pruefungAnfrage } from '../coach/pfade'
import { StrategieAbschnitt } from '../coach/StrategieAbschnitt'
import { StrategieFokus } from '../coach/StrategieFokus'
import { gruppiereIdeen } from '../coach/ideen'
import {
  fragBild,
  fragCoach,
  fragKonflikte,
  fragPfadPruefung,
  fragPfadVorschlag,
  fragStrategie,
  fragWeltKarte,
  schlageVor,
  NICHT_DEPLOYED,
  type CoachErgebnis,
} from '../coach/aufruf'
import {
  FRAGEN_MAX,
  armeOffen,
  fuegeEntwurfEin,
  giltAlsGesichert,
  kurzeRueckmeldungen,
  leeresBild,
  nutztTiefgang,
  wuensche,
} from '../coach/bild'
import { ERFAHRUNG_MIN, gleicheEingabe, kuerzeErfahrung, leereDu, ohneErfahrung } from '../coach/du'
import {
  DENKPARTNER_HINWEIS,
  GESPRAECH_HINWEIS,
  VERLAUF_MAX,
  aktualisiereIdee,
  aktualisierePfad,
  denkpartnerFehlt,
  ersetzeVorschlaege,
  legePfadFest,
  loesePfad,
  ladeBild,
  ladeDuStaende,
  ladeGespraech,
  leeresGespraech,
  legeZielAn,
  neueEtappen,
  ladeIdeen,
  ladeWelt,
  speichereBild,
  setzeHauptpfad,
  speichereDu,
  speichereGespraech,
  speicherePruefung,
  speichereWelt,
  speichereWeltKarte,
  speicherHinweis,
} from '../coach/daten'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { datumInTagen } from '../lib/datum'
import { schreibeProfiltextFuerZiel } from '../lib/lebenslauf'
import { lesePdfText } from '../lib/pdf'
import { abmelden, ladeProfil, ladeRueckmeldungen } from '../lib/supabase'
import { useMaschinenArbeit } from '../maschine/maschine'
import type {
  BildStand,
  BildUrteil,
  CoachGespraech as Gespraech,
  CoachNachricht,
  DuEingabe,
  DuStand,
  Etappe,
  Idee,
  IdeeAenderung,
  KonflikteErfolg,
  PfadAenderung,
  PfadEntscheidung,
  PfadPruefungErfolg,
  PfadVorschlagErfolg,
  PunktEinordnung,
  Rueckmeldung,
  WeltKarte,
} from '../types'
import { PFAD_GRENZE, PRUEF_ABSTAND_TAGE, RAHMEN } from '../types'

type Meldung = { art: 'erfolg' | 'fehler' | 'hinweis'; text: string } | null

/** Woran die KI gerade arbeitet. Solange das gesetzt ist, sind die Knöpfe gesperrt. */
type KiArbeit = null | 'entwurf' | 'antwort' | 'frage' | 'konflikte' | 'gespraech' | { weltFuer: string } | { pfadFuer: string }

const meldungKlassen = {
  erfolg: 'bg-green-50 text-green-900',
  fehler: 'bg-red-50 text-red-900',
  hinweis: 'bg-amber-50 text-amber-950',
}

/** Die Reiter der Seite. Jeder fasst Abschnitte zusammen, die zusammengehören. */
const REITER = [
  { id: 'gespraech', name: 'Gespräch' },
  { id: 'bild', name: 'Dein Bild' },
  { id: 'welt', name: 'Die Welt' },
  { id: 'ziele', name: 'Ziele und Pfade' },
  { id: 'rueck', name: 'Rückmeldungen' },
] as const
type Reiter = (typeof REITER)[number]['id']

/** In welchem Reiter ein Abschnitt (seine id) liegt. Links wie #pfade wechseln damit den Reiter. */
const ABSCHNITT_REITER: Record<string, Reiter> = {
  sternkarte: 'ziele',
  gespraech: 'gespraech',
  du: 'bild',
  welt: 'welt',
  ziele: 'ziele',
  pfade: 'ziele',
  strategie: 'ziele',
  erfahrung: 'rueck',
}

const SPEICHERN_FEHLER =
  'Speichern hat nicht geklappt. Vermutlich ist die Internetverbindung kurz weg gewesen oder die Anmeldung abgelaufen. Bitte noch einmal versuchen.'

function kiText(ki: KiArbeit, schlaegtVor: boolean): string {
  if (schlaegtVor) return 'Richtungen werden geprüft …'
  if (ki === 'entwurf') return 'Deine Unterlagen werden gelesen …'
  if (ki === 'antwort' || ki === 'frage') return 'Die KI denkt mit …'
  if (ki === 'gespraech') return 'Der Coach denkt nach …'
  if (ki === 'konflikte') return 'Die Rangfolge wird auf Konflikte geprüft …'
  if (ki && typeof ki === 'object' && 'pfadFuer' in ki) return 'Der Pfad wird durchdacht …'
  if (ki) return 'Die Weltkarte wird gezeichnet …'
  return ''
}

function spaeteres(a: string | null, b: string | null): string | null {
  if (!a) return b
  if (!b) return a
  return Date.parse(a) > Date.parse(b) ? a : b
}

export function CoachPage() {
  const { session } = useAuth()
  const userId = session?.user.id
  const navigate = useNavigate()

  const [laedt, setLaedt] = useState(true)
  const [ladeFehler, setLadeFehler] = useState<string | null>(null)
  const [staende, setStaende] = useState<DuStand[]>([])
  const [aktiverStand, setAktiverStand] = useState<string | null>(null)
  const [eingabe, setEingabe] = useState<DuEingabe>(leereDu())
  const [erfahrungAusProfil, setErfahrungAusProfil] = useState(false)
  const [profilText, setProfilText] = useState({ lebenslauf: '', zusatz: '' })
  const [bild, setBild] = useState<BildStand>(leeresBild())
  const [denkpartnerHinweis, setDenkpartnerHinweis] = useState<string | null>(null)
  const [gespraech, setGespraech] = useState<Gespraech>(leeresGespraech())
  const [gespraechHinweis, setGespraechHinweis] = useState<string | null>(null)
  const [neuePunkte, setNeuePunkte] = useState(0)
  const [gespraechFehler, setGespraechFehler] = useState<string | null>(null)
  const [zielSpeichert, setZielSpeichert] = useState<number | null>(null)
  // Kommt jemand mit /coach#pfade (z. B. aus der Stellensuche), öffnet sich gleich der passende Reiter.
  const [reiter, setReiter] = useState<Reiter>(() => ABSCHNITT_REITER[window.location.hash.slice(1)] ?? 'gespraech')
  const [notizen, setNotizen] = useState('')
  const [text, setText] = useState('')
  const [offen, setOffen] = useState('')
  const [weltGespeichert, setWeltGespeichert] = useState({ notizen: '', text: '', offen: '' })
  const [weltAm, setWeltAm] = useState<string | null>(null)
  const [ideen, setIdeen] = useState<Idee[]>([])
  const [rueckmeldungen, setRueckmeldungen] = useState<Rueckmeldung[]>([])
  const [erfahrungFehler, setErfahrungFehler] = useState(false)
  const [meldung, setMeldung] = useState<Meldung>(null)
  const [speichertDu, setSpeichertDu] = useState(false)
  const [speichertNotizen, setSpeichertNotizen] = useState(false)
  const [speichertEinschaetzung, setSpeichertEinschaetzung] = useState(false)
  const [speichertId, setSpeichertId] = useState<string | null>(null)
  const [liestPdf, setLiestPdf] = useState(false)
  const [schlaegtVor, setSchlaegtVor] = useState(false)
  const [ki, setKi] = useState<KiArbeit>(null)

  useMaschinenArbeit('coach', schlaegtVor || ki !== null, kiText(ki, schlaegtVor))

  const vorlage = staende.find((stand) => stand.id === aktiverStand)?.eingabe ?? leereDu()
  const geaendert = !gleicheEingabe(eingabe, vorlage)
  const beschaeftigt = schlaegtVor || ki !== null

  useEffect(() => {
    if (!userId) return
    let abgebrochen = false
    Promise.all([
      ladeDuStaende(userId),
      ladeWelt(userId),
      ladeIdeen(userId),
      ladeRueckmeldungen(),
      ladeBild(userId),
      ladeProfil(userId),
      ladeGespraech(userId),
    ]).then(([du, welt, ideenErgebnis, erfahrung, bildErgebnis, profilErgebnis, gespraechErgebnis]) => {
      if (abgebrochen) return
      const fehler = du.error ?? welt.error ?? ideenErgebnis.error
      if (fehler) {
        setLadeFehler(
          speicherHinweis(
            fehler,
            'Der Stand konnte nicht geladen werden. Vermutlich ist die Internetverbindung unterbrochen. Deine Daten sind nicht verloren.',
          ),
        )
      } else {
        setStaende(du.staende)
        const lebenslauf = profilErgebnis.profil?.cv_text?.trim() ?? ''
        setProfilText({ lebenslauf, zusatz: profilErgebnis.profil?.zusatz?.trim() ?? '' })
        if (du.staende[0]) {
          setAktiverStand(du.staende[0].id)
          setEingabe(du.staende[0].eingabe)
        } else if (lebenslauf.length >= ERFAHRUNG_MIN) {
          setEingabe({ ...leereDu(), erfahrung: kuerzeErfahrung(lebenslauf).text })
          setErfahrungAusProfil(true)
        }
        if (welt.welt) {
          setNotizen(welt.welt.notizen)
          setText(welt.welt.text)
          setOffen(welt.welt.offen)
          setWeltGespeichert({ notizen: welt.welt.notizen, text: welt.welt.text, offen: welt.welt.offen })
          setWeltAm(welt.welt.aktualisiert_am)
        }
        setIdeen(ideenErgebnis.ideen)
        if (bildErgebnis.error) {
          setDenkpartnerHinweis(
            denkpartnerFehlt(bildErgebnis.error)
              ? DENKPARTNER_HINWEIS
              : 'Das Bild von dir konnte nicht geladen werden. Bitte die Seite neu laden.',
          )
        } else {
          setBild(bildErgebnis.bild)
        }
        // Fehlt die Tabelle, lässt sich trotzdem sprechen. Das Gespräch gilt dann nur bis zum Neuladen.
        if (gespraechErgebnis.error) setGespraechHinweis(GESPRAECH_HINWEIS)
        else setGespraech(gespraechErgebnis.gespraech)
      }
      if (erfahrung.error) setErfahrungFehler(true)
      else setRueckmeldungen(erfahrung.rueckmeldungen)
      setLaedt(false)
    })
    return () => {
      abgebrochen = true
    }
  }, [userId])

  /** Öffnet den Reiter, in dem der Abschnitt liegt, und rollt dorthin. */
  function geheZu(abschnitt: string) {
    const ziel = ABSCHNITT_REITER[abschnitt]
    if (!ziel) return
    setReiter(ziel)
    // Erst nach dem Umschalten ist der Abschnitt sichtbar und hat eine Position.
    window.setTimeout(() => document.getElementById(abschnitt)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }

  /** Links der Form #abschnitt (Kreislauf, Rücksprünge, Hinweise) wechseln den Reiter, statt ins Leere zu springen. */
  function ankerKlick(event: MouseEvent<HTMLDivElement>) {
    const href = (event.target as Element).closest('a')?.getAttribute('href')
    if (!href?.startsWith('#')) return
    event.preventDefault()
    geheZu(href.slice(1))
  }

  // Nach dem Laden zu dem Abschnitt rollen, der in der Adresse steht.
  useEffect(() => {
    if (laedt || !window.location.hash) return
    const abschnitt = window.location.hash.slice(1)
    if (!ABSCHNITT_REITER[abschnitt]) return
    const timer = window.setTimeout(() => document.getElementById(abschnitt)?.scrollIntoView({ block: 'start' }), 60)
    return () => window.clearTimeout(timer)
  }, [laedt])

  /** Was die KI als Lebenslauf liest: der eigene Text im Coach, sonst der aus dem Profil. */
  function lebenslaufFuerKi(): string {
    const eigen = eingabe.erfahrung.trim()
    return kuerzeErfahrung(eigen.length >= ERFAHRUNG_MIN ? eigen : profilText.lebenslauf).text
  }

  /** Gemeinsame Behandlung der Fälle, in denen die KI kein Ergebnis liefert. true = weitermachen. */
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

  async function duSichern(du: DuEingabe, erfolgstext: string): Promise<boolean> {
    if (!userId) return false
    const vergleich = staende.find((stand) => stand.id === aktiverStand)?.eingabe
    if (vergleich && gleicheEingabe(du, vergleich)) {
      setEingabe(du)
      return true
    }
    setSpeichertDu(true)
    const { stand, error } = await speichereDu(userId, du)
    setSpeichertDu(false)
    if (error || !stand) {
      setMeldung({ art: 'fehler', text: speicherHinweis(error, SPEICHERN_FEHLER) })
      return false
    }
    setStaende((liste) => [stand, ...liste.filter((alt) => alt.id !== stand.id)].slice(0, 20))
    setAktiverStand(stand.id)
    setEingabe(stand.eingabe)
    setErfahrungAusProfil(false)
    if (erfolgstext) setMeldung({ art: 'erfolg', text: erfolgstext })
    return true
  }

  function standSpeichern() {
    const { text: erfahrung, gekuerzt } = kuerzeErfahrung(eingabe.erfahrung)
    const du = { ...eingabe, erfahrung }
    const hinweis = gekuerzt ? ' Stand gespeichert. Der Erfahrungstext war sehr lang und wurde gekürzt.' : 'Stand gespeichert.'
    void duSichern(du, hinweis)
  }

  function standWaehlen(id: string) {
    const stand = staende.find((eintrag) => eintrag.id === id)
    if (!stand) return
    if (geaendert && !window.confirm('Die Änderungen an diesem Stand sind nicht gespeichert. Trotzdem den anderen Stand öffnen?')) {
      return
    }
    setEingabe(stand.eingabe)
    setAktiverStand(id)
    setMeldung(null)
  }

  async function pdfLesen(datei: File) {
    setLiestPdf(true)
    setMeldung(null)
    try {
      const roh = await lesePdfText(datei)
      if (!roh) {
        setMeldung({
          art: 'hinweis',
          text: 'Das PDF enthält keinen lesbaren Text (eingescannt?). Bitte Text einfügen.',
        })
      } else {
        const gekuerzt = kuerzeErfahrung(roh)
        setEingabe((aktuell) => ({ ...aktuell, erfahrung: gekuerzt.text }))
        setMeldung({
          art: 'hinweis',
          text: gekuerzt.gekuerzt
            ? 'Text ausgelesen und gekürzt. Bitte prüfen und dann speichern.'
            : 'Text ausgelesen. Bitte prüfen und dann speichern.',
        })
      }
    } catch {
      setMeldung({ art: 'fehler', text: 'Das PDF konnte nicht gelesen werden. Bitte den Text einfügen.' })
    } finally {
      setLiestPdf(false)
    }
  }

  // ---------- Bild von dir ----------

  async function bildSichern(neu: Pick<BildStand, 'punkte' | 'gespraech' | 'frage'>, erfolgstext: string) {
    if (!userId) return
    setBild((alt) => ({ ...alt, ...neu }))
    const { bild: gespeichert, error } = await speichereBild(userId, neu)
    if (error || !gespeichert) {
      setMeldung({ art: 'fehler', text: speicherHinweis(error, SPEICHERN_FEHLER) })
      return
    }
    setBild(gespeichert)
    if (erfolgstext) setMeldung({ art: 'erfolg', text: erfolgstext })
  }

  async function bildFragen(modus: 'entwurf' | 'antwort' | 'frage', antwort?: { frage: string; antwort: string }) {
    setKi(modus)
    setMeldung(null)
    const ergebnis = await fragBild({
      modus,
      lebenslauf: lebenslaufFuerKi(),
      zusatz: profilText.zusatz.slice(0, 4000),
      rahmen: ohneErfahrung(eingabe),
      rueckmeldungen: kurzeRueckmeldungen(rueckmeldungen),
      punkte: bild.punkte.map(({ id, bereich, text: inhalt, art, urteil }) => ({ id, bereich, text: inhalt, art, urteil })),
      gespraech: bild.gespraech.slice(-FRAGEN_MAX),
      antwort,
      arme_offen: nutztTiefgang(bild.punkte) ? armeOffen(bild.punkte) : undefined,
    })
    setKi(null)
    if (!ergebnisOk(ergebnis)) return

    const punkte = fuegeEntwurfEin(bild.punkte, ergebnis.daten.neue_punkte, modus === 'entwurf')
    const gespraech = antwort ? [...bild.gespraech, antwort] : bild.gespraech
    const frage = gespraech.length >= FRAGEN_MAX ? null : ergebnis.daten.naechste_frage
    const dazu = punkte.length - bild.punkte.length
    const erfolgstext =
      modus === 'entwurf'
        ? 'Ein paar Vermutungen aus den Unterlagen sind da. Entscheide, was stimmt – das Gespräch bleibt die Hauptquelle.'
        : modus === 'frage' && !antwort
          ? frage
            ? 'Erste Frage ist da. Erzähl konkret – daraus wird das Bild.'
            : ''
          : dazu > 0
            ? `${dazu} ${dazu === 1 ? 'neuer Punkt' : 'neue Punkte'} im Bild. Schau, ob ${dazu === 1 ? 'er stimmt' : 'sie stimmen'}.`
            : ''
    await bildSichern({ punkte, gespraech, frage }, erfolgstext)
  }

  function urteilen(id: string, urteil: BildUrteil, korrektur?: string) {
    const punkte = bild.punkte.map((punkt) =>
      punkt.id === id ? { ...punkt, urteil, text: urteil === 'korrigiert' && korrektur ? korrektur : punkt.text } : punkt,
    )
    void bildSichern({ punkte, gespraech: bild.gespraech, frage: bild.frage }, '')
  }

  // ---------- Offenes Gespräch mit dem Coach ----------

  async function gespraechSichern(neu: Pick<Gespraech, 'verlauf' | 'merkzettel'>) {
    setGespraech({ ...neu, aktualisiert_am: new Date().toISOString() })
    if (!userId || gespraechHinweis) return
    const { error } = await speichereGespraech(userId, neu)
    if (error) setGespraechHinweis(GESPRAECH_HINWEIS)
  }

  /** true, wenn der Coach geantwortet hat. Bei einem Fehler bleibt das Gespräch, wie es war. */
  async function gespraechSenden(nachricht: string): Promise<boolean> {
    const vorher = gespraech
    const frage: CoachNachricht = { rolle: 'du', text: nachricht.slice(0, 4000), am: new Date().toISOString() }
    setGespraech({ ...vorher, verlauf: [...vorher.verlauf, frage] })
    setKi('gespraech')
    setMeldung(null)
    setGespraechFehler(null)
    setNeuePunkte(0)

    const ergebnis = await fragCoach({
      nachricht: frage.text,
      verlauf: vorher.verlauf.slice(-16),
      merkzettel: vorher.merkzettel,
      erfahrung: lebenslaufFuerKi().slice(0, 8000),
      rahmen: ohneErfahrung(eingabe),
      punkte: bild.punkte.slice(0, 60).map(({ bereich, text: inhalt, urteil, regal, herkunft }) => ({ bereich, text: inhalt, urteil, regal, herkunft })),
      ziele: ideen
        .filter((idee) => idee.status !== 'zurueckgestellt')
        .slice(0, 12)
        .map((idee) => ({
          titel: idee.titel,
          stand: idee.pfad_haupt ? 'hauptpfad' : idee.pfad_seit ? 'pfad' : idee.status === 'erforschen' ? 'zielpool' : 'vorschlag',
          stern_satz: idee.stern_satz,
          hypothese: idee.hypothese,
          gelernt: idee.welt_karte?.gelernt ?? '',
          strecke: idee.strecke,
          etappen: idee.etappen.map((etappe) => `${etappe.erledigt ? '[erledigt] ' : ''}${etappe.text}`),
        })),
      welt_notizen: notizen.trim().slice(0, 4000),
      rueckmeldungen: kurzeRueckmeldungen(rueckmeldungen),
    })
    setKi(null)
    // Fehler stehen im Gespräch selbst, nicht oben auf der Seite: dort, wo die Person gerade hinsieht.
    if (ergebnis.art !== 'ok') {
      setGespraech(vorher)
      if (ergebnis.art === 'nicht_angemeldet') {
        void abmelden().then(() => navigate('/login', { replace: true }))
      } else if (ergebnis.art === 'eingabe') {
        setGespraechFehler(ergebnis.meldung)
      } else if (ergebnis.titel === NICHT_DEPLOYED) {
        setGespraechFehler(
          'Der Coach ist noch nicht auf dem neuesten Stand: Die Function „coach“ muss neu deployed werden (supabase functions deploy coach).',
        )
      } else {
        setGespraechFehler(`${ergebnis.titel} ${ergebnis.ursache}`)
      }
      return false
    }

    const antwort: CoachNachricht = { rolle: 'coach', text: ergebnis.daten.antwort, am: new Date().toISOString() }
    // Ein Ziel, das es unter demselben Titel schon gibt, wird nicht noch einmal angeboten.
    const vorschlag = ergebnis.daten.ziel_vorschlag
    if (vorschlag && !ideen.some((idee) => idee.titel.trim().toLowerCase() === vorschlag.titel.trim().toLowerCase())) {
      antwort.ziel = vorschlag
    }
    await gespraechSichern({
      verlauf: [...vorher.verlauf, frage, antwort].slice(-VERLAUF_MAX),
      // Lässt die KI den Merkzettel weg, bleibt der bisherige stehen.
      merkzettel: ergebnis.daten.merkzettel || vorher.merkzettel,
    })

    // Was der Coach über die Person vermutet, kommt als offener Punkt ins Bild. Dort entscheidet sie.
    const punkte = fuegeEntwurfEin(bild.punkte, ergebnis.daten.neue_punkte, false)
    const dazu = punkte.length - bild.punkte.length
    if (dazu > 0 && !denkpartnerHinweis) {
      await bildSichern({ punkte, gespraech: bild.gespraech, frage: bild.frage }, '')
      setNeuePunkte(dazu)
    }
    return true
  }

  /** Legt das Ziel aus einer Nachricht des Coachs in den Zielpool und merkt sich das an der Nachricht. */
  async function zielUebernehmen(index: number) {
    const nachricht = gespraech.verlauf[index]
    if (!userId || !nachricht?.ziel || nachricht.ziel_uebernommen) return
    setZielSpeichert(index)
    setGespraechFehler(null)
    const { idee, error } = await legeZielAn(userId, nachricht.ziel)
    setZielSpeichert(null)
    if (error || !idee) {
      setGespraechFehler(speicherHinweis(error, 'Das Ziel konnte nicht angelegt werden. Bitte noch einmal versuchen.'))
      return
    }
    setIdeen((liste) => [idee, ...liste])
    await gespraechSichern({
      verlauf: gespraech.verlauf.map((alt, i) => (i === index ? { ...alt, ziel_uebernommen: true } : alt)),
      merkzettel: gespraech.merkzettel,
    })
  }

  function gespraechLeeren() {
    if (!window.confirm('Den Verlauf leeren? Der Merkzettel und das Bild von dir bleiben erhalten.')) return
    setNeuePunkte(0)
    void gespraechSichern({ verlauf: [], merkzettel: gespraech.merkzettel })
  }

  // ---------- Tiefgang: Rangfolge der Wünsche ----------

  function punktEinordnen(id: string, einordnung: PunktEinordnung) {
    const punkte = bild.punkte.map((punkt) => {
      if (punkt.id !== id) return punkt
      const neu = { ...punkt }
      // Ein leerer String nimmt die Einordnung zurück.
      if (einordnung.arm !== undefined) neu.arm = einordnung.arm || undefined
      if (einordnung.regal !== undefined) neu.regal = einordnung.regal || undefined
      if (einordnung.herkunft !== undefined) neu.herkunft = einordnung.herkunft || undefined
      return neu
    })
    void bildSichern({ punkte, gespraech: bild.gespraech, frage: bild.frage }, '')
  }

  async function konflikteSuchen(): Promise<KonflikteErfolg | null> {
    setKi('konflikte')
    setMeldung(null)
    const ergebnis = await fragKonflikte({
      wuensche: wuensche(bild.punkte)
        .filter((punkt) => punkt.regal)
        .slice(0, 30)
        .map((punkt) => ({ text: punkt.text, regal: punkt.regal!, arm: punkt.arm ?? '', herkunft: punkt.herkunft ?? '' })),
      rahmen: { zeit: eingabe.zeit, geld: eingabe.geld },
    })
    setKi(null)
    return ergebnisOk(ergebnis) ? ergebnis.daten : null
  }


  // ---------- Welt ----------

  async function weltSichern(
    werte: { notizen: string; text: string; offen: string },
    erfolgstext: string,
    quelle: 'notizen' | 'einschaetzung' | 'still',
  ): Promise<boolean> {
    if (!userId) return false
    if (quelle === 'notizen') setSpeichertNotizen(true)
    if (quelle === 'einschaetzung') setSpeichertEinschaetzung(true)
    const { welt, error } = await speichereWelt(userId, werte)
    setSpeichertNotizen(false)
    setSpeichertEinschaetzung(false)
    if (error || !welt) {
      setMeldung({ art: 'fehler', text: speicherHinweis(error, SPEICHERN_FEHLER) })
      return false
    }
    setNotizen(welt.notizen)
    setText(welt.text)
    setOffen(welt.offen)
    setWeltGespeichert({ notizen: welt.notizen, text: welt.text, offen: welt.offen })
    setWeltAm(welt.aktualisiert_am)
    if (erfolgstext) setMeldung({ art: 'erfolg', text: erfolgstext })
    return true
  }

  async function karteSichern(idee: Idee, karte: WeltKarte, erfolgstext: string) {
    setSpeichertId(idee.id)
    const { idee: neu, error } = await speichereWeltKarte(idee.id, karte)
    setSpeichertId(null)
    if (error || !neu) {
      setMeldung({ art: 'fehler', text: speicherHinweis(error, SPEICHERN_FEHLER) })
      return
    }
    setIdeen((liste) => liste.map((alt) => (alt.id === neu.id ? neu : alt)))
    setWeltAm(new Date().toISOString())
    setMeldung({ art: 'erfolg', text: erfolgstext })
  }

  async function weltKarteErstellen(idee: Idee, gelernt: string) {
    setKi({ weltFuer: idee.id })
    setMeldung(null)
    const bisher = idee.welt_karte
    const ergebnis = await fragWeltKarte({
      idee: {
        titel: idee.titel,
        a_satz: idee.a_satz,
        stern_satz: idee.stern_satz,
        strecke: idee.strecke,
        welt_satz: idee.welt_satz,
        naechster_blick: idee.naechster_blick,
      },
      rahmen: { ort: eingabe.ort, zeit: eingabe.zeit, geld: eingabe.geld },
      staerken: bild.punkte
        .filter((punkt) => punkt.bereich === 'koennen' && giltAlsGesichert(punkt))
        .map((punkt) => punkt.text)
        .slice(0, 12),
      gelernt: gelernt.trim(),
      rueckmeldungen: kurzeRueckmeldungen(rueckmeldungen),
      karte_bisher: bisher
        ? {
            alltag: bisher.alltag,
            einstieg: bisher.einstieg,
            wandel: bisher.wandel,
            unklar: bisher.unklar,
            pruefen: bisher.pruefen,
            aus_rueckmeldungen: bisher.aus_rueckmeldungen,
          }
        : null,
    })
    setKi(null)
    if (!ergebnisOk(ergebnis)) return
    const karte: WeltKarte = { ...ergebnis.daten, gelernt: gelernt.trim(), erstellt_am: new Date().toISOString() }
    await karteSichern(idee, karte, bisher ? 'Die Karte ist aktualisiert.' : 'Die Weltkarte ist da.')
  }

  function gelerntSpeichern(idee: Idee, gelernt: string) {
    if (!idee.welt_karte) return
    void karteSichern(idee, { ...idee.welt_karte, gelernt: gelernt.trim() }, 'Gespeichert.')
  }

  // ---------- Ziele ----------

  async function ideeSpeichern(id: string, aenderung: IdeeAenderung) {
    setSpeichertId(id)
    setMeldung(null)
    const { idee, error } = await aktualisiereIdee(id, aenderung)
    setSpeichertId(null)
    if (error || !idee) {
      setMeldung({ art: 'fehler', text: speicherHinweis(error, SPEICHERN_FEHLER) })
      return
    }
    setIdeen((liste) => liste.map((alt) => (alt.id === id ? idee : alt)))
    const textNachStatus =
      aenderung.status === 'erforschen'
        ? 'Gemerkt, liegt jetzt im Zielpool. Mit „Als Pfad festlegen“ wird daraus ein Ziel für Stellensuche und Tracker.'
        : aenderung.status === 'zurueckgestellt'
          ? 'Zurückgestellt.'
          : 'Gespeichert.'
    setMeldung({ art: 'erfolg', text: textNachStatus })
  }

  // ---------- Pfade ----------

  /** Gemeinsames Speichern für alle Änderungen an einem Pfad. true, wenn es geklappt hat. */
  async function pfadAendern(
    id: string,
    lauf: () => PromiseLike<{ idee: Idee | null; error: Parameters<typeof speicherHinweis>[0] }>,
    erfolgstext: string,
  ): Promise<boolean> {
    setSpeichertId(id)
    setMeldung(null)
    const { idee, error } = await lauf()
    setSpeichertId(null)
    if (error || !idee) {
      setMeldung({ art: 'fehler', text: speicherHinweis(error, SPEICHERN_FEHLER) })
      return false
    }
    // Es gibt nur einen Hauptpfad: Wird dieser es, verlieren die anderen das Kennzeichen.
    setIdeen((liste) =>
      liste.map((alt) => (alt.id === idee.id ? idee : idee.pfad_haupt ? { ...alt, pfad_haupt: false } : alt)),
    )
    if (erfolgstext) setMeldung({ art: 'erfolg', text: erfolgstext })
    return true
  }

  async function pfadFestlegen(idee: Idee) {
    const erster = gruppiereIdeen(ideen).pfade.length === 0
    const ok = await pfadAendern(
      idee.id,
      () => legePfadFest(idee, datumInTagen(PRUEF_ABSTAND_TAGE)),
      'Festgelegt. Schreib jetzt auf, warum du glaubst, dass der Pfad passt.',
    )
    // Der erste Pfad ist automatisch der Hauptpfad. Scheitert das, bleibt er trotzdem Pfad.
    if (ok && erster && userId) await pfadAendern(idee.id, () => setzeHauptpfad(userId, idee.id), '')
    if (ok) geheZu('pfade')
  }

  /** Aus der Zielkarte heraus: erst die Angaben der Karte sichern, dann in einem Zug als Pfad festlegen. */
  async function direktFestlegen(idee: Idee, aenderung: IdeeAenderung) {
    setSpeichertId(idee.id)
    setMeldung(null)
    const { idee: gesichert, error } = await aktualisiereIdee(idee.id, aenderung)
    setSpeichertId(null)
    if (error || !gesichert) {
      setMeldung({ art: 'fehler', text: speicherHinweis(error, SPEICHERN_FEHLER) })
      return
    }
    setIdeen((liste) => liste.map((alt) => (alt.id === gesichert.id ? gesichert : alt)))
    await pfadFestlegen(gesichert)
  }

  function pfadLoesen(idee: Idee) {
    void pfadAendern(idee.id, () => loesePfad(idee.id), 'Kein Pfad mehr. Das Ziel liegt wieder im Zielpool.')
  }

  function pfadHaupt(idee: Idee) {
    if (!userId) return
    void pfadAendern(idee.id, () => setzeHauptpfad(userId, idee.id), 'Das ist jetzt dein Hauptpfad.')
  }

  function pfadSpeichern(idee: Idee, aenderung: PfadAenderung) {
    void pfadAendern(idee.id, () => aktualisierePfad(idee.id, aenderung), 'Pfad gespeichert.')
  }

  function pfadPruefen(idee: Idee, entscheidung: PfadEntscheidung, notiz: string) {
    const pruefung = { am: new Date().toISOString(), entscheidung, notiz }
    const text =
      entscheidung === 'beenden'
        ? 'Pfad beendet. Das Ziel ist zurückgestellt, die Bewerbungen dazu bleiben.'
        : 'Prüfung festgehalten. In vier Wochen wieder.'
    void pfadAendern(idee.id, () => speicherePruefung(idee, pruefung, datumInTagen(PRUEF_ABSTAND_TAGE)), text)
  }

  /** Etappen abhaken, ergänzen, umsortieren. Ohne Erfolgsmeldung, damit das Abhaken nicht stört. */
  function etappenSpeichern(idee: Idee, etappen: Etappe[]) {
    void pfadAendern(idee.id, () => aktualisierePfad(idee.id, { etappen }), '')
  }

  /** Der Coach entwickelt die Strategie. Erledigte Etappen bleiben stehen. */
  async function strategieEntwickeln(idee: Idee) {
    setKi({ pfadFuer: idee.id })
    setMeldung(null)
    const ergebnis = await fragStrategie({
      idee: {
        titel: idee.titel,
        a_satz: idee.a_satz,
        stern_satz: idee.stern_satz,
        strecke: idee.strecke,
        weil: idee.weil,
        welt_satz: idee.welt_satz,
        hypothese: idee.hypothese,
      },
      rahmen: { ort: eingabe.ort, zeit: eingabe.zeit, geld: eingabe.geld },
      staerken: bild.punkte
        .filter((punkt) => punkt.bereich === 'koennen' && giltAlsGesichert(punkt))
        .map((punkt) => punkt.text)
        .slice(0, 12),
      etappen_bisher: idee.etappen.map(({ text: inhalt, erledigt }) => ({ text: inhalt, erledigt })),
      merkzettel: gespraech.merkzettel,
    })
    setKi(null)
    if (!ergebnisOk(ergebnis)) return
    // Was schon erledigt ist, bleibt abgehakt. Der Rest kommt neu vom Coach.
    const erledigt = idee.etappen.filter((etappe) => etappe.erledigt)
    const offen = neueEtappen(ergebnis.daten).filter(
      (neu) => !erledigt.some((alt) => alt.text.trim().toLowerCase() === neu.text.trim().toLowerCase()),
    )
    await pfadAendern(idee.id, () => aktualisierePfad(idee.id, { etappen: [...erledigt, ...offen] }), 'Die Strategie steht. Änder, was nicht passt.')
  }

  async function profiltextSchreiben(idee: Idee, bisher: string): Promise<string | null> {
    if (!userId) return null
    setMeldung(null)
    const ergebnis = await schreibeProfiltextFuerZiel(
      userId,
      { titel: idee.titel, stern_satz: idee.stern_satz, welt_satz: idee.welt_satz, etappen: idee.etappen.map((etappe) => etappe.text) },
      bisher,
    )
    if (ergebnis.art === 'nicht_angemeldet') {
      void abmelden().then(() => navigate('/login', { replace: true }))
      return null
    }
    if (ergebnis.art === 'hinweis') {
      setMeldung({ art: 'fehler', text: ergebnis.text })
      return null
    }
    return ergebnis.text
  }

  async function pfadVorschlag(idee: Idee): Promise<PfadVorschlagErfolg | null> {
    setKi({ pfadFuer: idee.id })
    setMeldung(null)
    const ergebnis = await fragPfadVorschlag({
      idee: {
        titel: idee.titel,
        a_satz: idee.a_satz,
        stern_satz: idee.stern_satz,
        strecke: idee.strecke,
        weil: idee.weil,
        welt_satz: idee.welt_satz,
        naechster_blick: idee.naechster_blick,
      },
      bild: bild.punkte.filter(giltAlsGesichert).map(({ bereich, text: inhalt }) => ({ bereich, text: inhalt })).slice(0, 30),
      unklar: idee.welt_karte?.unklar ?? [],
    })
    setKi(null)
    return ergebnisOk(ergebnis) ? ergebnis.daten : null
  }

  async function pfadPruefungLesen(idee: Idee): Promise<PfadPruefungErfolg | null> {
    setKi({ pfadFuer: idee.id })
    setMeldung(null)
    const ergebnis = await fragPfadPruefung(pruefungAnfrage(idee, rueckmeldungen))
    setKi(null)
    return ergebnisOk(ergebnis) ? ergebnis.daten : null
  }

  async function vorschlagen() {
    if (!userId) return
    if (eingabe.erfahrung.trim().length < ERFAHRUNG_MIN) {
      setMeldung({
        art: 'fehler',
        text: 'Schreib ein paar Sätze zu dem, was du schon kannst. Sonst hat die Strecke keinen Anfang.',
      })
      return
    }

    setSchlaegtVor(true)
    setMeldung(null)
    const gekuerzt = kuerzeErfahrung(eingabe.erfahrung)
    const du = { ...eingabe, erfahrung: gekuerzt.text }

    const duOk = await duSichern(du, '')
    if (!duOk) {
      setSchlaegtVor(false)
      return
    }

    const notizenOk = await weltSichern({ notizen, text, offen }, '', 'still')
    if (!notizenOk) {
      setSchlaegtVor(false)
      return
    }

    // „Weg damit“ ist ein Wunsch, dem die Person bewusst nicht folgt. Er geht nicht in die Vorschläge ein.
    const gesichert = bild.punkte
      .filter((punkt) => giltAlsGesichert(punkt) && punkt.regal !== 'weg')
      .map(({ bereich, text: inhalt, regal, herkunft }) => ({ bereich, text: inhalt, regal, herkunft }))
    const ergebnis = await schlageVor({
      rahmen: RAHMEN,
      du,
      welt_notizen: notizen.trim() || undefined,
      merkzettel: gespraech.merkzettel.trim() || undefined,
      bild: gesichert.length > 0 ? gesichert : undefined,
    })

    if (!ergebnisOk(ergebnis)) {
      setSchlaegtVor(false)
      return
    }

    const ersetzt = await ersetzeVorschlaege(userId, ergebnis.daten.ideen)
    if (!ersetzt.ideen) {
      setMeldung({
        art: 'fehler',
        text: speicherHinweis(ersetzt.error, 'Die Vorschläge konnten nicht gespeichert werden. Die Merkliste ist unverändert.'),
      })
      setSchlaegtVor(false)
      return
    }
    setIdeen(ersetzt.ideen)

    const weltNeu = { notizen, text: ergebnis.daten.welt.text, offen: ergebnis.daten.welt.offen }
    const weltOk = await weltSichern(weltNeu, '', 'still')
    if (!weltOk) {
      setText(weltNeu.text)
      setOffen(weltNeu.offen)
    }
    setSchlaegtVor(false)

    const teile = ['Neue Vorschläge sind da. Was du weiter erforschen wolltest, steht oben.']
    if (ersetzt.alteGeblieben) teile.push('Alte Vorschläge konnten nicht ersetzt werden.')
    if (!weltOk) teile.push('Die Welt-Notiz konnte nicht gespeichert werden. Unten noch einmal speichern.')
    if (gekuerzt.gekuerzt) teile.push('Der Erfahrungstext war sehr lang und wurde gekürzt.')
    setMeldung({ art: ersetzt.alteGeblieben || !weltOk ? 'hinweis' : 'erfolg', text: teile.join(' ') })
    geheZu('ziele')
  }

  if (laedt) return <Ladehinweis text="Dein Stand wird geladen …" />

  const ziele = gruppiereIdeen(ideen).erforschen
  const duAm = spaeteres(staende[0]?.erstellt_am ?? null, bild.aktualisiert_am)
  const hatUnterlagen = lebenslaufFuerKi().length >= ERFAHRUNG_MIN || kurzeRueckmeldungen(rueckmeldungen).length > 0

  const denkpartner = denkpartnerHinweis ? (
    <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">{denkpartnerHinweis}</p>
  ) : (
    <>
      {bild.punkte.length === 0 && (
        <p className="rounded-md bg-petrol-hell/60 px-3 py-2 text-sm text-gray-800">
          Das Bild füllt sich im{' '}
          <a href="#gespraech" className="font-medium text-petrol underline">
            Gespräch mit dem Coach
          </a>
          . Was er dabei über dich vermutet, erscheint hier, und du sagst, ob es stimmt.
        </p>
      )}
      <BildVonDir
        bild={bild}
        neuSeit={staende[0]?.erstellt_am ?? null}
        onUrteil={urteilen}
        onAusUnterlagen={() => void bildFragen('entwurf')}
        ausUnterlagenLaeuft={ki === 'entwurf'}
        gesperrt={beschaeftigt}
        hatUnterlagen={hatUnterlagen}
      />
      <Rangfolge
        punkte={bild.punkte}
        onEinordnen={punktEinordnen}
        onKonflikte={konflikteSuchen}
        konflikteLaufen={ki === 'konflikte'}
        gesperrt={beschaeftigt}
      />
    </>
  )

  const karten = denkpartnerHinweis ? (
    <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">{denkpartnerHinweis}</p>
  ) : ziele.length === 0 ? (
    <p className="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">
      Noch kein Ziel. Leg unter{' '}
      <a href="#ziele" className="text-petrol underline">
        Ziele
      </a>{' '}
      eine Richtung auf die Merkliste, dann entsteht hier ihre Weltkarte.
    </p>
  ) : (
    <div className="space-y-4">
      {ziele.map((idee) => (
        <WeltKarteAnsicht
          key={`${idee.id}-${idee.welt_karte?.erstellt_am ?? ''}`}
          idee={idee}
          onErstellen={(gelernt) => void weltKarteErstellen(idee, gelernt)}
          onGelerntSpeichern={(gelernt) => gelerntSpeichern(idee, gelernt)}
          arbeitet={typeof ki === 'object' && ki !== null && 'weltFuer' in ki && ki.weltFuer === idee.id}
          speichert={speichertId === idee.id}
          gesperrt={beschaeftigt}
        />
      ))}
    </div>
  )

  const schritt = naechsterSchritt(gespraech.verlauf.length, bild.punkte, ideen, rueckmeldungen)
  const offeneVermutungen = bild.punkte.filter((punkt) => punkt.urteil === 'offen' && punkt.art === 'vermutung').length
  const pfadeFaellig = gruppiereIdeen(ideen).pfade.filter((pfad) => pruefGrund(pfad, rueckmeldungen)).length
  const marken: Partial<Record<Reiter, number>> = { bild: offeneVermutungen, ziele: pfadeFaellig }

  return (
    <div className="space-y-6" onClick={ankerKlick}>
      <div>
        <h1 className="font-titel text-2xl font-bold text-petrol-dunkel">Karrierecoach</h1>
        <p className="mt-1 text-sm text-gray-600">
          Vom Gespräch über dein Bild und die Arbeitswelt zu Zielen, auf die du dich festlegst.
        </p>
      </div>

      {ladeFehler && <LadeFehler titel="Der Stand konnte nicht geladen werden." text={ladeFehler} />}

      {!ladeFehler && (
        <>
          <section aria-label="Nächster Schritt" className="rounded-xl border border-orange/40 bg-creme/60 p-4">
            <ol className="mb-3 flex flex-wrap gap-x-1 gap-y-2 text-xs" aria-label="Wo du stehst">
              {STUFEN.map((stufe, index) => {
                const nr = index + 1
                return (
                  <li key={stufe} className="flex items-center gap-1" aria-current={nr === schritt.stufe ? 'step' : undefined}>
                    <span
                      className={`flex size-5 items-center justify-center rounded-full text-[11px] font-semibold ${
                        nr < schritt.stufe
                          ? 'bg-petrol text-white'
                          : nr === schritt.stufe
                            ? 'bg-orange text-white'
                            : 'border border-gray-300 bg-white text-gray-500'
                      }`}
                    >
                      {nr}
                    </span>
                    <span className={nr === schritt.stufe ? 'font-semibold text-tinte' : 'text-gray-600'}>{stufe}</span>
                    {nr < STUFEN.length && <span aria-hidden="true" className="mx-1 h-px w-4 bg-gray-300 sm:w-8" />}
                  </li>
                )
              })}
            </ol>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-orange-800">Dein nächster Schritt</p>
                <p className="font-semibold">{schritt.titel}</p>
                <p className="mt-0.5 text-sm text-gray-700">{schritt.text}</p>
              </div>
              {schritt.ziel.startsWith('/') ? (
                <Link to={schritt.ziel} className="shrink-0 rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel">
                  {schritt.knopf}
                </Link>
              ) : (
                <a href={`#${schritt.ziel}`} className="shrink-0 rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel">
                  {schritt.knopf}
                </a>
              )}
            </div>
          </section>

          <div className="flex flex-wrap gap-1 border-b border-gray-200" role="tablist" aria-label="Bereiche des Karrierecoachs">
            {REITER.map(({ id, name }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`reiter-${id}`}
                aria-selected={reiter === id}
                aria-controls={`bereich-${id}`}
                onClick={() => setReiter(id)}
                className={[
                  '-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium sm:px-4',
                  reiter === id ? 'border-petrol text-petrol' : 'border-transparent text-gray-600 hover:text-gray-900',
                ].join(' ')}
              >
                {name}
                {(marken[id] ?? 0) > 0 && (
                  <span className="rounded-full bg-orange px-1.5 text-xs font-semibold text-white" aria-label={`${marken[id]} offen`}>
                    {marken[id]}
                  </span>
                )}
              </button>
            ))}
          </div>
        </>
      )}

      {meldung && (
        <p role={meldung.art === 'fehler' ? 'alert' : 'status'} className={`rounded-md px-3 py-2 text-sm ${meldungKlassen[meldung.art]}`}>
          {meldung.text}
        </p>
      )}

      {/* Alle Bereiche bleiben eingebaut und werden nur ausgeblendet. So gehen Eingaben beim Wechsel nicht verloren. */}
      {!ladeFehler && (
        <>
          <div id="bereich-gespraech" role="tabpanel" aria-labelledby="reiter-gespraech" hidden={reiter !== 'gespraech'}>
          <CoachGespraech
            gespraech={gespraech}
            onSenden={gespraechSenden}
            onMerkzettel={(text) => void gespraechSichern({ verlauf: gespraech.verlauf, merkzettel: text })}
            onZiel={(index) => void zielUebernehmen(index)}
            zielSpeichert={zielSpeichert}
            onLeeren={gespraechLeeren}
            arbeitet={ki === 'gespraech'}
            gesperrt={beschaeftigt}
            hinweis={gespraechHinweis}
            fehler={gespraechFehler}
            neuePunkte={neuePunkte}
          />
          </div>
          <div id="bereich-bild" role="tabpanel" aria-labelledby="reiter-bild" hidden={reiter !== 'bild'}>
          <DuAbschnitt
            eingabe={eingabe}
            onChange={setEingabe}
            onSpeichern={standSpeichern}
            onStandWaehlen={standWaehlen}
            onPdf={(datei) => void pdfLesen(datei)}
            staende={staende}
            aktiverStand={aktiverStand}
            geaendert={geaendert}
            speichert={speichertDu}
            liestPdf={liestPdf}
            gesperrt={beschaeftigt}
            denkpartner={denkpartner}
            formularOffen={false}
            erfahrungAusProfil={erfahrungAusProfil}
          />
          </div>
          <div id="bereich-welt" role="tabpanel" aria-labelledby="reiter-welt" hidden={reiter !== 'welt'}>
          <WeltAbschnitt
            karten={karten}
            notizen={notizen}
            text={text}
            offen={offen}
            onNotizen={setNotizen}
            onText={setText}
            onOffen={setOffen}
            onNotizenSpeichern={() => void weltSichern({ notizen, text, offen }, 'Notizen gespeichert.', 'notizen')}
            onEinschaetzungSpeichern={() =>
              void weltSichern({ notizen, text, offen }, 'Einschätzung gespeichert.', 'einschaetzung')
            }
            notizenGeaendert={notizen !== weltGespeichert.notizen}
            einschaetzungGeaendert={text !== weltGespeichert.text || offen !== weltGespeichert.offen}
            speichertNotizen={speichertNotizen}
            speichertEinschaetzung={speichertEinschaetzung}
            gesperrt={beschaeftigt}
          />
          </div>
          <div id="bereich-ziele" role="tabpanel" aria-labelledby="reiter-ziele" hidden={reiter !== 'ziele'} className="space-y-8">
          <Sternkarte ziele={ziele} />
          <StrategieAbschnitt
            ideen={ideen}
            onSpeichern={(id, aenderung) => void ideeSpeichern(id, aenderung)}
            onFestlegen={
              gruppiereIdeen(ideen).pfade.length < PFAD_GRENZE ? (idee, aenderung) => void direktFestlegen(idee, aenderung) : undefined
            }
            onVorschlagen={() => void vorschlagen()}
            speichertId={speichertId}
            schlaegtVor={schlaegtVor}
            kannVorschlagen={eingabe.erfahrung.trim().length >= ERFAHRUNG_MIN && !beschaeftigt}
            schonWas={ideen.length > 0}
          />
          <PfadeAbschnitt
            ideen={ideen}
            rueckmeldungen={rueckmeldungen}
            onFestlegen={(idee) => void pfadFestlegen(idee)}
            onLoesen={pfadLoesen}
            onHaupt={pfadHaupt}
            onSpeichern={pfadSpeichern}
            onVorschlag={pfadVorschlag}
            onPruefungLesen={pfadPruefungLesen}
            onPruefung={pfadPruefen}
            onEtappen={etappenSpeichern}
            onStrategie={(idee) => void strategieEntwickeln(idee)}
            onProfiltext={profiltextSchreiben}
            staerken={bild.punkte.filter((punkt) => punkt.bereich === 'koennen' && giltAlsGesichert(punkt)).map((punkt) => punkt.text).slice(0, 12)}
            erfahrung={eingabe.erfahrung}
            speichertId={speichertId}
            kiFuer={typeof ki === 'object' && ki !== null && 'pfadFuer' in ki ? ki.pfadFuer : null}
            gesperrt={beschaeftigt}
          />
          <StrategieFokus ziel={ziele[0] ?? null} eingabe={eingabe} />
          </div>
          <div id="bereich-rueck" role="tabpanel" aria-labelledby="reiter-rueck" hidden={reiter !== 'rueck'}>
          <ErfahrungAbschnitt eintraege={rueckmeldungen} fehler={erfahrungFehler} />
          </div>

          <details className="rounded-lg border border-gray-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-medium">Überblick: So hängt alles zusammen</summary>
            <div className="mt-4">
              <Kreislauf
                stand={kreislaufStand(rueckmeldungen, duAm, weltAm, ziele[0] ?? null)}
                duAm={duAm}
                weltAm={weltAm}
                ziele={ziele}
              />
            </div>
          </details>
        </>
      )}

      <p className="text-xs text-gray-500">
        Want-Box und Schnittmenge folgen Tim Urban (Wait But Why, 2018); „was die Welt braucht“ und Versuche auch 80.000
        Hours. Deren Texte und Grafiken sind hier nicht eingebaut.
      </p>
    </div>
  )
}
