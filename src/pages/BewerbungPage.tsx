import { Entwurfsschutz } from '../components/Entwurfsschutz'
import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { AbgeschicktKasten } from '../components/bewerbung/AbgeschicktKasten'
import { AnschreibenEditor } from '../components/bewerbung/AnschreibenEditor'
import { DownloadKasten } from '../components/bewerbung/DownloadKasten'
import { LebenslaufZurStelle } from '../components/bewerbung/LebenslaufZurStelle'
import { NachverfolgungFormular } from '../components/bewerbung/NachverfolgungFormular'
import { PruefenSchritt, type SchreibAuftrag } from '../components/bewerbung/PruefenSchritt'
import { Schlusspruefung } from '../components/bewerbung/Schlusspruefung'
import { Schritte, type Schritt } from '../components/bewerbung/Schritte'
import { VerlaufListe } from '../components/bewerbung/VerlaufListe'
import { StatusAuswahl } from '../components/StatusAuswahl'
import { UnterschriftKasten } from '../components/UnterschriftKasten'
import { useAuth } from '../auth/AuthContext'
import { schreibeAbsaetzeUm, schreibeNeu } from '../lib/api'
import { LEERE_TEILE, setzeZusammen } from '../lib/anschreiben'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { useMaschinenArbeit } from '../maschine/maschine'
import { starteMaschinenTon, stoppeMaschinenTon } from '../maschine/maschinenTon'
import { datumInTagen, formatiereDatum, istUeberfaellig } from '../lib/datum'
import { ladePfade } from '../coach/daten'
import { abmelden, aktualisiereBewerbung, ladeBewerbung, ladeVerlauf, loescheBewerbung } from '../lib/supabase'
import type {
  AbsatzAuftrag,
  AnschreibenTeile,
  Bewerbung,
  BewerbungAenderung,
  BewerbungStatus,
  Idee,
  Kanal,
  Kreativitaet,
  VerlaufEintrag,
} from '../types'

type Meldung = { art: 'erfolg' | 'fehler'; text: string } | null

export function BewerbungPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const ort = useLocation()

  const [bewerbung, setBewerbung] = useState<Bewerbung | null>(null)
  const [verlauf, setVerlauf] = useState<VerlaufEintrag[]>([])
  const [pfade, setPfade] = useState<Idee[]>([])
  const [zustand, setZustand] = useState<'laedt' | 'da' | 'nicht_gefunden' | 'fehler'>('laedt')
  const [meldung, setMeldung] = useState<Meldung>(null)
  const [statusSpeichert, setStatusSpeichert] = useState(false)
  const [neuSchreibtGerade, setNeuSchreibtGerade] = useState(false)
  /** Fassung vor dem letzten Neu-Schreiben – für „Vorherige Fassung wiederherstellen“. */
  const [vorherigeFassung, setVorherigeFassung] = useState<AnschreibenTeile | null>(null)
  /** Zählt hoch, wenn eine Fassung von außen kommt (KI oder Wiederherstellen) – dann baut sich der Editor neu auf. */
  const [editorVersion, setEditorVersion] = useState(0)
  const userId = useAuth().session?.user.id
  /** Zählt hoch, wenn die Unterschrift geändert wurde: Download und Vorschau lesen sie dann neu. */
  const [briefOffen, setBriefOffen] = useState(false)
  const [profilOffen, setProfilOffen] = useState(false)
  const [notizOffen, setNotizOffen] = useState(false)
  const [unterschriftStand, setUnterschriftStand] = useState(0)
  /** Vom Nutzer gewählter Schritt. null: Die Seite wählt den, der gerade dran ist. */
  // Kommt man von der Lebenslauf-Seite (…#lebenslauf), öffnet sich gleich das Blatt „Lebenslauf zur Stelle“.
  const [schrittWahl, setSchrittWahl] = useState<Schritt | null>(() => (window.location.hash === '#lebenslauf' ? 'schreiben' : null))
  /** Welches Blatt im Schritt „Schreiben“ oben liegt. */
  const [blatt, setBlatt] = useState<'brief' | 'lebenslauf'>(() => (window.location.hash === '#lebenslauf' ? 'lebenslauf' : 'brief'))
  /** true direkt nach „Als abgeschickt markieren“: Dann gleiten die Blätter einmal in die Mappe. */
  const [geradeAbgeschickt, setGeradeAbgeschickt] = useState(false)

  const [geloescht, setGeloescht] = useState(false)
  const ungespeichert = briefOffen || profilOffen || notizOffen

  // Große Maschine: Das Video läuft, solange das Anschreiben neu geschrieben wird.
  useMaschinenArbeit('neu-schreiben', neuSchreibtGerade, 'Das ganze Anschreiben wird neu geschrieben …')
  useEffect(() => {
    if (neuSchreibtGerade) return () => stoppeMaschinenTon()
    stoppeMaschinenTon()
  }, [neuSchreibtGerade])
  const verlaufNeuLaden = useCallback(async (bewerbungId: string) => {
    const { verlauf } = await ladeVerlauf(bewerbungId)
    setVerlauf(verlauf)
  }, [])

  const hinweis = (ort.state as { hinweis?: string } | null)?.hinweis ?? null
  const anzeige = meldung ?? (hinweis ? { art: 'fehler' as const, text: hinweis } : null)

  useEffect(() => {
    if (!id) return
    let abgebrochen = false
    Promise.all([ladeBewerbung(id), ladeVerlauf(id), ladePfade()]).then(([b, v, p]) => {
      if (abgebrochen) return
      setPfade(p.pfade)
      if (b.error) setZustand('fehler')
      else if (!b.bewerbung) setZustand('nicht_gefunden')
      else {
        setBewerbung(b.bewerbung)
        setVerlauf(v.verlauf)
        setZustand('da')
      }
    })
    return () => {
      abgebrochen = true
    }
  }, [id])

  /** Gemeinsame Speicherfunktion für alle Bereiche der Seite. */
  async function speichern(aenderung: BewerbungAenderung, erfolgstext: string): Promise<boolean> {
    if (!bewerbung) return false
    setMeldung(null)
    const { bewerbung: neu, error } = await aktualisiereBewerbung(bewerbung.id, aenderung)
    if (error || !neu) {
      setMeldung({
        art: 'fehler',
        text: 'Speichern hat nicht geklappt. Vermutlich ist die Internetverbindung kurz weg gewesen oder die Anmeldung abgelaufen. Bitte noch einmal versuchen, sonst Seite neu laden.',
      })
      return false
    }
    setBewerbung(neu)
    setMeldung({ art: 'erfolg', text: erfolgstext })
    return true
  }

  async function statusAendern(status: BewerbungStatus) {
    if (!bewerbung) return
    setStatusSpeichert(true)
    const ok = await speichern({ status }, `Status auf „${status}“ gesetzt.`)
    setStatusSpeichert(false)
    if (ok) await verlaufNeuLaden(bewerbung.id)
  }

  function anschreibenSpeichern(teile: AnschreibenTeile) {
    return speichern(
      { anschreiben_json: teile, anschreiben: setzeZusammen(teile), betreff: teile.betreff || null },
      'Anschreiben gespeichert.',
    )
  }

  async function abschicken(kanal: Kanal | null) {
    if (!bewerbung) return
    const ok = await speichern(
      {
        status: 'Beworben',
        ...(kanal ? { kanal } : {}),
        // Einen schon geplanten Schritt nicht überschreiben.
        ...(bewerbung.naechster_schritt || bewerbung.naechster_schritt_am
          ? {}
          : { naechster_schritt: 'Nachfassen, falls noch keine Antwort da ist', naechster_schritt_am: datumInTagen(14) }),
      },
      'Als abgeschickt markiert. Der Tracker erinnert dich ans Nachfassen.',
    )
    if (ok) {
      setGeradeAbgeschickt(true)
      await verlaufNeuLaden(bewerbung.id)
    }
  }

  /** Aus dem Schritt „Prüfen“: schreiben mit den Entscheidungen zu Lücken und eigenen Belegen. */
  async function schreibenMitPlan(auftrag: SchreibAuftrag) {
    const { kreativitaet, wuensche, ...plan } = auftrag
    if (await neuSchreiben(kreativitaet, wuensche, plan)) setSchrittWahl('schreiben')
  }

  async function neuSchreiben(
    kreativitaet: Kreativitaet,
    wuensche: string,
    plan?: Pick<SchreibAuftrag, 'luecken_plan' | 'eigene_belege'>,
  ): Promise<boolean> {
    if (!bewerbung || neuSchreibtGerade) return false
    starteMaschinenTon()
    setNeuSchreibtGerade(true)
    setMeldung(null)
    try {
      // Stand vor dem Aufruf merken (die Seite hat gerade frisch gespeichert, falls es Änderungen gab).
      const { bewerbung: aktuell } = await ladeBewerbung(bewerbung.id)
      const vorher = aktuell?.anschreiben_json ?? bewerbung.anschreiben_json
      const ergebnis = await schreibeNeu({ bewerbung_id: bewerbung.id, kreativitaet, wuensche: wuensche || undefined, ...plan })

      switch (ergebnis.art) {
        case 'ok': {
          const { bewerbung: neu } = await ladeBewerbung(bewerbung.id)
          if (neu) setBewerbung(neu)
          const gabEsSchon = Boolean(vorher?.haupttext?.trim())
          setVorherigeFassung(gabEsSchon ? vorher : null)
          setEditorVersion((v) => v + 1)
          setMeldung({
            art: 'erfolg',
            text: gabEsSchon
              ? 'Neue Fassung ist da. Gefällt sie dir nicht, kannst du die vorherige wiederherstellen.'
              : 'Das Anschreiben ist da. Lies es gegen und schärf einzelne Absätze nach.',
          })
          return true
        }
        case 'nicht_angemeldet':
          await abmelden()
          navigate('/login', { replace: true })
          return false
        case 'eingabe':
          setMeldung({ art: 'fehler', text: ergebnis.meldung })
          return false
        case 'fehler':
          setMeldung({ art: 'fehler', text: `${ergebnis.titel} Vermutliche Ursache: ${ergebnis.ursache} Was du tun kannst: ${ergebnis.tipp}` })
          return false
        default:
          return false // „duplikat“ kommt beim Neu-Schreiben nicht vor
      }
    } finally {
      setNeuSchreibtGerade(false)
    }
  }

  /** Markierte Absätze überarbeiten lassen. Gespeichert wird erst, wenn der Nutzer im Editor speichert. */
  async function absaetzeUmschreiben(aenderungen: AbsatzAuftrag[], aktuell: string) {
    if (!bewerbung) return null
    setMeldung(null)
    const ergebnis = await schreibeAbsaetzeUm({
      bewerbung_id: bewerbung.id,
      modus: 'absaetze',
      aenderungen,
      anschreiben_aktuell: aktuell,
    })
    switch (ergebnis.art) {
      case 'ok':
        setMeldung({ art: 'erfolg', text: 'Überarbeitet. Prüfe die grün markierten Absätze und speichere, wenn sie passen.' })
        return ergebnis.daten.absaetze
      case 'nicht_angemeldet':
        await abmelden()
        navigate('/login', { replace: true })
        return null
      case 'eingabe':
        setMeldung({ art: 'fehler', text: ergebnis.meldung })
        return null
      case 'fehler':
        setMeldung({ art: 'fehler', text: `${ergebnis.titel} Vermutliche Ursache: ${ergebnis.ursache} Was du tun kannst: ${ergebnis.tipp}` })
        return null
      default:
        return null
    }
  }

  async function vorherigeWiederherstellen() {
    if (!vorherigeFassung) return
    const ok = await anschreibenSpeichern(vorherigeFassung)
    if (ok) {
      setVorherigeFassung(null)
      setEditorVersion((v) => v + 1)
      setMeldung({ art: 'erfolg', text: 'Vorherige Fassung wiederhergestellt.' })
    }
  }

  async function loeschen() {
    if (!bewerbung) return
    const sicher = window.confirm(
      `Bewerbung bei „${bewerbung.firma}“ wirklich löschen? Anschreiben, Notizen und Verlauf sind danach weg.`,
    )
    if (!sicher) return
    const { error } = await loescheBewerbung(bewerbung.id)
    if (error) {
      setMeldung({
        art: 'fehler',
        text: 'Löschen hat nicht geklappt. Vermutlich war die Internetverbindung kurz weg oder die Anmeldung ist abgelaufen. Bitte Seite neu laden und noch einmal versuchen.',
      })
      return
    }
    setGeloescht(true)
  }

  if (geloescht) return <Navigate to="/" replace />

  if (zustand === 'laedt') return <Ladehinweis text="Bewerbung wird geladen …" />
  if (zustand === 'fehler') {
    return (
      <LadeFehler
        titel="Die Bewerbung konnte nicht geladen werden."
        text="Vermutlich ist die Internetverbindung unterbrochen oder die Datenbank kurz nicht erreichbar. Deine Daten sind nicht verloren."
      />
    )
  }
  if (zustand === 'nicht_gefunden' || !bewerbung) {
    return (
      <section>
        <h1 className="mb-2 text-2xl font-semibold">Bewerbung nicht gefunden</h1>
        <p className="mb-4 text-gray-600">Diese Bewerbung gibt es nicht (mehr). Vielleicht wurde sie gelöscht.</p>
        <Link to="/" className="text-petrol underline">
          Zurück zum Tracker
        </Link>
      </section>
    )
  }

  const fristUeberfaellig = istUeberfaellig(bewerbung.bewerbungsfrist)
  const hatAnschreiben = Boolean(bewerbung.anschreiben_json?.haupttext?.trim())
  const abgeschickt = bewerbung.status !== 'Entwurf'
  // Ohne eigene Wahl zeigt die Seite den Schritt, der gerade dran ist.
  const schritt: Schritt =
    schrittWahl ?? (abgeschickt ? 'abschicken' : hatAnschreiben ? 'schreiben' : bewerbung.passungsplan || bewerbung.job_text ? 'pruefen' : 'abschicken')
  const erledigt: Schritt[] = [...(hatAnschreiben ? (['pruefen'] as const) : []), ...(abgeschickt ? (['schreiben', 'abschicken'] as const) : [])]

  function wechseln(ziel: Schritt) {
    if (schritt === ziel) return
    if (neuSchreibtGerade) {
      setMeldung({ art: 'fehler', text: 'Warte mit dem Wechsel, bis das Anschreiben fertig ist.' })
      return
    }
    if (ungespeichert && !window.confirm('Dieser Schritt enthält ungespeicherte Eingaben. Möchtest du sie verwerfen und den Schritt wechseln?')) return
    setSchrittWahl(ziel)
    requestAnimationFrame(() => {
      const aktiv = document.querySelector<HTMLElement>('[aria-current="step"]')
      aktiv?.focus({ preventScroll: true })
      aktiv?.scrollIntoView({ block: 'start' })
    })
  }

  return (
    <div className="space-y-6">
      <Entwurfsschutz aktiv={ungespeichert} />
      <Link to="/" className="text-sm text-petrol hover:underline">
        ← Alle Bewerbungen
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold break-words">{bewerbung.firma}</h1>
          <p className="mt-1 text-lg text-gray-700">{bewerbung.stelle}</p>
          <p className="mt-1 text-sm text-gray-500">
            {bewerbung.ort && `${bewerbung.ort} · `}
            <span className={fristUeberfaellig ? 'font-medium text-red-700' : ''}>
              Frist: {formatiereDatum(bewerbung.bewerbungsfrist)}
              {fristUeberfaellig && ' (abgelaufen)'}
            </span>
            {bewerbung.beworben_am && ` · beworben am ${formatiereDatum(bewerbung.beworben_am)}`}
          </p>
        </div>
        <StatusAuswahl
          wert={bewerbung.status}
          onAendern={statusAendern}
          gesperrt={statusSpeichert}
          beschriftung="Status der Bewerbung"
        />
      </header>

      {/* sticky: Die Meldung bleibt oben im Bild, auch wenn man weit unten beim Anschreiben arbeitet. */}
      {anzeige && (
        <div
          role={anzeige.art === 'fehler' ? 'alert' : 'status'}
          className={`sticky top-2 z-20 flex md:top-16 items-start justify-between gap-3 rounded-md border p-3 text-sm shadow-md ${
            anzeige.art === 'fehler' ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-green-800'
          }`}
        >
          <p>{anzeige.text}</p>
          <button
            type="button"
            onClick={() => {
              setMeldung(null)
              if (hinweis) navigate(ort.pathname, { replace: true, state: null })
            }}
            aria-label="Meldung schließen"
            className="shrink-0 font-bold"
          >
            ×
          </button>
        </div>
      )}

      <Schritte aktiv={schritt} erledigt={erledigt} onWahl={wechseln} />

      {schritt === 'pruefen' && (
        <>
          <PruefenSchritt
            key={bewerbung.id}
            bewerbung={bewerbung}
            hatAnschreiben={hatAnschreiben}
            startKreativitaet={startKreativitaet(bewerbung.kreativitaet)}
            schreibt={neuSchreibtGerade}
            onSchreiben={(auftrag) => void schreibenMitPlan(auftrag)}
            onWeiter={() => wechseln('schreiben')}
          />
          <AnzeigeText text={bewerbung.job_text} url={bewerbung.job_url} />
        </>
      )}

      {schritt === 'schreiben' &&
        (hatAnschreiben ? (
          <div className="space-y-6">
            {/* Zwei Blätter, ein Satz: Anschreiben und der Lebenslauf für diese Stelle. */}
            {bewerbung.job_text && (
              <div className="flex gap-1 border-b border-gray-200" role="group" aria-label="Unterlagen">
                {(
                  [
                    ['brief', 'Anschreiben'],
                    ['lebenslauf', 'Lebenslauf zur Stelle'],
                  ] as const
                ).map(([id, name]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={blatt === id}
                    onClick={() => setBlatt(id)}
                    className={`-mb-px min-h-11 border-b-2 px-2 sm:px-4 py-2 text-sm font-medium ${
                      blatt === id ? 'border-petrol text-petrol-dunkel' : 'border-transparent text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}

            {/* Beide bleiben eingehängt, damit ungespeicherte Eingaben einen Wechsel überstehen. */}
            <div hidden={blatt !== 'brief' && Boolean(bewerbung.job_text)}>
              {/* key: Kommt eine neue Fassung von der KI, wird der Editor frisch aufgebaut (sonst behält er seine Eingaben). */}
              <AnschreibenEditor
                key={editorVersion}
                onOffen={setBriefOffen}
                gespeichert={bewerbung.anschreiben_json ?? LEERE_TEILE}
                onSpeichern={anschreibenSpeichern}
                onAbsaetzeUmschreiben={absaetzeUmschreiben}
                startKreativitaet={startKreativitaet(bewerbung.kreativitaet)}
                neuSchreibtGerade={neuSchreibtGerade}
                onNeuSchreiben={(kreativitaet, wuensche) => void neuSchreiben(kreativitaet, wuensche)}
                onVorherigeWiederherstellen={vorherigeFassung ? vorherigeWiederherstellen : undefined}
                plan={bewerbung.passungsplan}
                onZumPruefen={() => wechseln('pruefen')}
                unterschriftStand={unterschriftStand}
              />
              {/* Unterschrift schon beim Schreiben: Sie erscheint sofort auf dem Blatt darüber. */}
              {userId && (
                <div className="mt-6">
                  <UnterschriftKasten userId={userId} stand={unterschriftStand} onGeaendert={() => setUnterschriftStand((stand) => stand + 1)} />
                </div>
              )}
            </div>
            {bewerbung.job_text && (
              <div hidden={blatt !== 'lebenslauf'}>
                <LebenslaufZurStelle
                  key={bewerbung.id}
                  bewerbung={bewerbung}
                  onOffen={setProfilOffen}
                  onFassung={(dokument) => setBewerbung({ ...bewerbung, lebenslauf_json: dokument })}
                  onHinweis={(text) => setMeldung({ art: 'fehler', text })}
                />
              </div>
            )}

            <AnzeigeText text={bewerbung.job_text} url={bewerbung.job_url} />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => wechseln('abschicken')}
                className="rounded-md bg-petrol px-5 py-2 font-medium text-white hover:bg-petrol-dunkel"
              >
                Weiter zum Abschicken
              </button>
            </div>
          </div>
        ) : (
          <section className="border-l-2 border-petrol bg-petrol-hell/50 p-5 text-gray-700">
            <h2 className="text-lg font-semibold text-gray-900">Noch kein Anschreiben</h2>
            <p className="mt-1">{bewerbung.job_text || bewerbung.passungsplan ? 'Prüfe zuerst die Anforderungen und lege fest, wie du mit Lücken umgehen möchtest.' : 'Für ein Anschreiben brauchst du den Text der Stellenanzeige. Lege dafür eine neue Bewerbung an.'}</p>
            <button
              type="button"
              onClick={() => wechseln('pruefen')}
              className="mt-3 rounded-md bg-petrol px-4 py-2 font-medium text-white hover:bg-petrol-dunkel"
            >
              Zum Prüfen
            </button>
          </section>
        ))}

      {schritt === 'abschicken' && (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-3">
            {abgeschickt && <AbgeschicktKasten key={bewerbung.status} bewerbung={bewerbung} onAbschicken={abschicken} feier={geradeAbgeschickt} />}
            {hatAnschreiben && <Schlusspruefung bewerbung={bewerbung} />}
            {hatAnschreiben && (
              <DownloadKasten
                key={unterschriftStand}
                bewerbung={bewerbung}
                onZumLebenslauf={
                  bewerbung.job_text
                    ? () => {
                        setBlatt('lebenslauf')
                        wechseln('schreiben')
                      }
                    : undefined
                }
              />
            )}
            {!abgeschickt && <AbgeschicktKasten key={bewerbung.status} bewerbung={bewerbung} onAbschicken={abschicken} />}
            {hatAnschreiben && userId && <UnterschriftKasten userId={userId} stand={unterschriftStand} onGeaendert={() => setUnterschriftStand((stand) => stand + 1)} />}
          </div>
          <div className="space-y-6 lg:col-span-2 lg:border-l lg:border-gray-200 lg:pl-6">
            <NachverfolgungFormular onOffen={setNotizOffen} bewerbung={bewerbung} pfade={pfade} onSpeichern={(a) => speichern(a, 'Gespeichert.')} />
            <VerlaufListe verlauf={verlauf} />
          </div>
        </div>
      )}

      <p className="border-t border-gray-200 pt-4">
        <button type="button" onClick={loeschen} className="text-sm text-red-700 underline hover:text-red-900">
          Bewerbung löschen
        </button>
      </p>
    </div>
  )
}

/** Zuletzt verwendete Kreativität aus der Datenbank (Text) → Zahl 1–5, sonst 3. */
function startKreativitaet(wert: string | null): Kreativitaet {
  const zahl = parseInt(wert ?? '', 10)
  return zahl >= 1 && zahl <= 5 ? (zahl as Kreativitaet) : 3
}

/** Die Original-Anzeige, eingeklappt – zum Nachlesen beim Prüfen des Anschreibens. */
function AnzeigeText({ text, url }: { text: string | null; url: string | null }) {
  if (!text && !url) return null
  return (
    <details id="anzeige" className="rounded-lg border border-gray-200 bg-white p-4">
      <summary className="cursor-pointer font-medium">Stellenanzeige anzeigen</summary>
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="mt-2 block text-sm break-all text-petrol underline">
          {url}
        </a>
      )}
      {text && <p className="mt-3 text-sm whitespace-pre-wrap text-gray-700">{text}</p>}
    </details>
  )
}
