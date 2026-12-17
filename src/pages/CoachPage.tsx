import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { BildVonDir } from '../coach/BildVonDir'
import { DuAbschnitt } from '../coach/DuAbschnitt'
import { ErfahrungAbschnitt } from '../coach/ErfahrungAbschnitt'
import { Nachfrage } from '../coach/Nachfrage'
import { WeltAbschnitt } from '../coach/WeltAbschnitt'
import { WeltKarteAnsicht } from '../coach/WeltKarteAnsicht'
import { Kreislauf } from '../coach/Kreislauf'
import { kreislaufStand } from '../coach/kreislaufStand'
import { StrategieAbschnitt } from '../coach/StrategieAbschnitt'
import { StrategieFokus } from '../coach/StrategieFokus'
import { gruppiereIdeen } from '../coach/ideen'
import { fragBild, fragWeltKarte, schlageVor, type CoachErgebnis } from '../coach/aufruf'
import { FRAGEN_MAX, fuegeEntwurfEin, giltAlsGesichert, kurzeRueckmeldungen, leeresBild } from '../coach/bild'
import { ERFAHRUNG_MIN, gleicheEingabe, kuerzeErfahrung, leereDu, ohneErfahrung } from '../coach/du'
import {
  DENKPARTNER_HINWEIS,
  aktualisiereIdee,
  denkpartnerFehlt,
  ersetzeVorschlaege,
  ladeBild,
  ladeDuStaende,
  ladeIdeen,
  ladeWelt,
  speichereBild,
  speichereDu,
  speichereWelt,
  speichereWeltKarte,
  speicherHinweis,
} from '../coach/daten'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { lesePdfText } from '../lib/pdf'
import { abmelden, ladeProfil, ladeRueckmeldungen } from '../lib/supabase'
import { useMaschinenArbeit } from '../maschine/maschine'
import type { BildStand, BildUrteil, DuEingabe, DuStand, Idee, IdeeAenderung, Rueckmeldung, WeltKarte } from '../types'
import { RAHMEN } from '../types'

type Meldung = { art: 'erfolg' | 'fehler' | 'hinweis'; text: string } | null

/** Woran die KI gerade arbeitet. Solange das gesetzt ist, sind die Knöpfe gesperrt. */
type KiArbeit = null | 'entwurf' | 'antwort' | 'frage' | { weltFuer: string }

const meldungKlassen = {
  erfolg: 'bg-green-50 text-green-900',
  fehler: 'bg-red-50 text-red-900',
  hinweis: 'bg-amber-50 text-amber-950',
}

const SPEICHERN_FEHLER =
  'Speichern hat nicht geklappt. Vermutlich ist die Internetverbindung kurz weg gewesen oder die Anmeldung abgelaufen. Bitte noch einmal versuchen.'

function kiText(ki: KiArbeit, schlaegtVor: boolean): string {
  if (schlaegtVor) return 'Richtungen werden geprüft …'
  if (ki === 'entwurf') return 'Deine Unterlagen werden gelesen …'
  if (ki === 'antwort' || ki === 'frage') return 'Die KI denkt mit …'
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
    ]).then(([du, welt, ideenErgebnis, erfahrung, bildErgebnis, profilErgebnis]) => {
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
      }
      if (erfahrung.error) setErfahrungFehler(true)
      else setRueckmeldungen(erfahrung.rueckmeldungen)
      setLaedt(false)
    })
    return () => {
      abgebrochen = true
    }
  }, [userId])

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

  function antworten(antwort: string) {
    if (!bild.frage) return
    void bildFragen('antwort', { frage: bild.frage.frage, antwort: antwort.slice(0, 2000) })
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
        ? 'Liegt jetzt oben auf der Merkliste.'
        : aenderung.status === 'zurueckgestellt'
          ? 'Zurückgestellt.'
          : 'Gespeichert.'
    setMeldung({ art: 'erfolg', text: textNachStatus })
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

    const gesichert = bild.punkte.filter(giltAlsGesichert).map(({ bereich, text: inhalt }) => ({ bereich, text: inhalt }))
    const ergebnis = await schlageVor({
      rahmen: RAHMEN,
      du,
      welt_notizen: notizen.trim() || undefined,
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
    document.getElementById('ziele')?.scrollIntoView({ behavior: 'smooth' })
  }

  if (laedt) return <Ladehinweis text="Dein Stand wird geladen …" />

  const ziele = gruppiereIdeen(ideen).erforschen
  const duAm = spaeteres(staende[0]?.erstellt_am ?? null, bild.aktualisiert_am)
  const hatUnterlagen = lebenslaufFuerKi().length >= ERFAHRUNG_MIN || kurzeRueckmeldungen(rueckmeldungen).length > 0

  const denkpartner = denkpartnerHinweis ? (
    <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">{denkpartnerHinweis}</p>
  ) : (
    <>
      <Nachfrage
        frage={bild.frage}
        gespraech={bild.gespraech}
        onAntwort={antworten}
        onStarten={() => void bildFragen('frage')}
        onWeiterfragen={() => void bildFragen('frage')}
        arbeitet={ki === 'antwort' || ki === 'frage'}
        gesperrt={beschaeftigt}
      />
      <BildVonDir
        bild={bild}
        neuSeit={staende[0]?.erstellt_am ?? null}
        onUrteil={urteilen}
        onAusUnterlagen={() => void bildFragen('entwurf')}
        ausUnterlagenLaeuft={ki === 'entwurf'}
        gesperrt={beschaeftigt}
        hatUnterlagen={hatUnterlagen}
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
          arbeitet={typeof ki === 'object' && ki !== null && ki.weltFuer === idee.id}
          speichert={speichertId === idee.id}
          gesperrt={beschaeftigt}
        />
      ))}
    </div>
  )

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-titel text-2xl font-bold text-petrol-dunkel">Karrierecoach</h1>
      </div>
      {!ladeFehler && (
        <Kreislauf
          stand={kreislaufStand(rueckmeldungen, duAm, weltAm, ziele[0] ?? null)}
          duAm={duAm}
          weltAm={weltAm}
          ziele={ziele}
        />
      )}

      {ladeFehler && <LadeFehler titel="Der Stand konnte nicht geladen werden." text={ladeFehler} />}

      {meldung && (
        <p role={meldung.art === 'fehler' ? 'alert' : 'status'} className={`rounded-md px-3 py-2 text-sm ${meldungKlassen[meldung.art]}`}>
          {meldung.text}
        </p>
      )}

      {!ladeFehler && (
        <>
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
          <StrategieAbschnitt
            ideen={ideen}
            onSpeichern={(id, aenderung) => void ideeSpeichern(id, aenderung)}
            onVorschlagen={() => void vorschlagen()}
            speichertId={speichertId}
            schlaegtVor={schlaegtVor}
            kannVorschlagen={eingabe.erfahrung.trim().length >= ERFAHRUNG_MIN && !beschaeftigt}
            schonWas={ideen.length > 0}
          />
          <StrategieFokus ziel={ziele[0] ?? null} eingabe={eingabe} />
          <ErfahrungAbschnitt eintraege={rueckmeldungen} fehler={erfahrungFehler} />
        </>
      )}

      <p className="text-xs text-gray-500">
        Want-Box und Schnittmenge folgen Tim Urban (Wait But Why, 2018); „was die Welt braucht“ und Versuche auch 80.000
        Hours. Deren Texte und Grafiken sind hier nicht eingebaut.
      </p>
    </div>
  )
}
