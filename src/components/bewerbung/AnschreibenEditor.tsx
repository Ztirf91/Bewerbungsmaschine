import './dokumente.css'
import { useEffect, useState } from 'react'
import { findeFloskeln, zaehleWoerter } from '../../lib/anschreiben'
import { briefDatum, briefFuss, type Brief } from '../../lib/brief'
import type { AbsatzAuftrag, AnschreibenTeile, Kreativitaet, Passungsplan } from '../../types'
import { useMaschinenArbeit } from '../../maschine/maschine'
import { starteMaschinenTon, stoppeMaschinenTon } from '../../maschine/maschinenTon'
import { briefGestaltung, briefStil } from '../../lib/briefGestaltung'
import { AbsatzBlock } from './AbsatzBlock'
import { BriefMass } from './BriefMass'
import { useBriefRahmen } from './briefRahmen'
import { NeuSchreibenKasten } from './NeuSchreibenKasten'
import { Randnotizen } from './Randnotizen'

interface Props {
  onOffen: (offen: boolean) => void
  /** Der gespeicherte Stand. Kommt eine neue Fassung von außen, baut die Seite den Editor per `key` neu auf. */
  gespeichert: AnschreibenTeile
  onSpeichern: (teile: AnschreibenTeile) => Promise<boolean>
  /** Schickt markierte Absätze an die KI. Gibt die neuen Texte zurück oder null bei Fehler (Meldung zeigt die Seite). */
  onAbsaetzeUmschreiben: (auftraege: AbsatzAuftrag[], aktuell: string) => Promise<{ nr: number; text: string; leitsatz?: string }[] | null>
  startKreativitaet: Kreativitaet
  neuSchreibtGerade: boolean
  onNeuSchreiben: (kreativitaet: Kreativitaet, wuensche: string) => void
  onVorherigeWiederherstellen?: () => void
  /** Analyse der Stelle: Daraus entstehen die Notizen am Rand des Blatts. */
  plan?: Passungsplan | null
  onZumPruefen?: () => void
  /** Zähler der Seite: ändert sich, wenn die Unterschrift hinterlegt oder entfernt wurde. */
  unterschriftStand?: number
}

/** Im Editor ist der Haupttext eine Liste von Absätzen – so lässt sich jeder einzeln bearbeiten und markieren. */
interface Entwurf {
  betreff: string
  anrede: string
  absaetze: string[]
  /** Leitsatz je Absatz – leer, wenn unbekannt */
  leitsaetze: string[]
  schlusssatz: string
  grussformel: string
  absender_name: string
}

function zuEntwurf(t: AnschreibenTeile): Entwurf {
  const absaetze = t.haupttext.split(/\n\s*\n/).map((a) => a.trim()).filter(Boolean)
  const liste = absaetze.length ? absaetze : ['']
  // Leitsätze nur übernehmen, wenn ihre Zahl zu den Absätzen passt – sonst würden sie falsch zugeordnet.
  const passend = t.leitsaetze && t.leitsaetze.length === liste.length ? t.leitsaetze : liste.map(() => '')
  return { ...t, absaetze: liste, leitsaetze: passend }
}

function zuTeilen(e: Entwurf): AnschreibenTeile {
  const { absaetze, leitsaetze, ...rest } = e
  const behalten = absaetze.map((a, i) => ({ text: a.trim(), leitsatz: leitsaetze[i] ?? '' })).filter((x) => x.text)
  const teile: AnschreibenTeile = { ...rest, haupttext: behalten.map((x) => x.text).join('\n\n') }
  if (behalten.some((x) => x.leitsatz)) teile.leitsaetze = behalten.map((x) => x.leitsatz)
  return teile
}

/** Vergleicht zwei Fassungen inhaltlich (Leitsätze sind eine Liste, daher per JSON). */
function gleich(a: AnschreibenTeile, b: AnschreibenTeile) {
  return JSON.stringify({ ...a, leitsaetze: a.leitsaetze ?? [] }) === JSON.stringify({ ...b, leitsaetze: b.leitsaetze ?? [] })
}

/** Ganzes Anschreiben mit nummerierten Absätzen – damit die KI weiß, wo die markierten Absätze stehen. */
function mitNummern(e: Entwurf): string {
  return [e.anrede, ...e.absaetze.map((a, i) => `[${i + 1}] ${a}`), e.schlusssatz].join('\n\n')
}

export function AnschreibenEditor(props: Props) {
  const { onOffen, gespeichert, onSpeichern, onAbsaetzeUmschreiben, startKreativitaet, neuSchreibtGerade, onNeuSchreiben, onVorherigeWiederherstellen, plan, onZumPruefen, unterschriftStand } = props
  /** Absatz, auf dem Maus oder Tastatur stehen: Die Notizen dazu leuchten. Und umgekehrt. */
  const [absatzImBlick, setAbsatzImBlick] = useState<number | null>(null)
  const [notizImBlick, setNotizImBlick] = useState<number | null>(null)

  const [entwurf, setEntwurf] = useState<Entwurf>(() => zuEntwurf(gespeichert))
  const [speichert, setSpeichert] = useState(false)
  /** Markierte Absätze (Index → Wunsch) */
  const [markiert, setMarkiert] = useState<Record<number, string>>({})
  const [kiArbeitet, setKiArbeitet] = useState(false)
  /** Text vor der KI-Überarbeitung je Absatz – für „Rückgängig“ */
  const [vorher, setVorher] = useState<Record<number, string>>({})
  const [vorherLeit, setVorherLeit] = useState<Record<number, string>>({})

  // Rahmen des Blatts: Fußzeile aus dem Profil, hinterlegte Unterschrift, Maßstab und die Prüfung auf eine Seite.
  const { profil, unterschrift } = useBriefRahmen(unterschriftStand)
  const [vorschau, setVorschau] = useState(false)
  const [zuLang, setZuLang] = useState(false)
  const teile = zuTeilen(entwurf)
  /** Der Brief im aktuellen, auch ungespeicherten Stand: für Datum, Fußzeile und die Messung. */
  const brief: Brief = {
    datum: briefDatum(),
    betreff: teile.betreff,
    anrede: teile.anrede,
    absaetze: teile.haupttext.split(/\n\s*\n/).filter(Boolean),
    schlusssatz: teile.schlusssatz,
    grussformel: teile.grussformel || 'Mit freundlichen Grüßen',
    name: teile.absender_name,
    ...briefFuss(profil, teile.absender_name),
    gestaltung: briefGestaltung(profil),
  }
  // Vergleich mit dem gespeicherten Stand in derselben Form (Absätze bereinigt), sonst gälte er sofort als „geändert“.
  const basis = zuTeilen(zuEntwurf(gespeichert))
  const geaendert = !gleich(teile, basis)
  const floskeln = findeFloskeln(teile)
  const woerter = zaehleWoerter(teile.haupttext)
  const anzahlMarkiert = Object.keys(markiert).length
  const gesperrt = neuSchreibtGerade || kiArbeitet || speichert
  useEffect(() => {
    onOffen(geaendert || gesperrt || anzahlMarkiert > 0)
    return () => onOffen(false)
  }, [onOffen, geaendert, gesperrt, anzahlMarkiert])

  // Während markierte Absätze überarbeitet werden, läuft die Maschine.
  useMaschinenArbeit('absaetze', kiArbeitet, 'Markierte Absätze werden überarbeitet …')

  function feld(name: Exclude<keyof Entwurf, 'absaetze' | 'leitsaetze'>, wert: string) {
    setEntwurf((alt) => ({ ...alt, [name]: wert }))
  }

  function absatzText(index: number, text: string) {
    setEntwurf((alt) => ({ ...alt, absaetze: alt.absaetze.map((a, i) => (i === index ? text : a)) }))
  }

  function markieren(index: number, an: boolean) {
    setMarkiert((alt) => {
      const neu = { ...alt }
      if (an) neu[index] = neu[index] ?? ''
      else delete neu[index]
      return neu
    })
  }

  async function markierteUmschreiben() {
    if (gesperrt) return
    const auftraege: AbsatzAuftrag[] = Object.entries(markiert).map(([index, wunsch]) => ({
      nr: Number(index) + 1,
      text: entwurf.absaetze[Number(index)],
      wunsch: wunsch.trim(),
    }))
    setKiArbeitet(true)
    const ergebnis = await onAbsaetzeUmschreiben(auftraege, mitNummern(entwurf))
    setKiArbeitet(false)
    if (!ergebnis) return

    const sicherung: Record<number, string> = { ...vorher }
    const sicherungLeit: Record<number, string> = { ...vorherLeit }
    const neueAbsaetze = [...entwurf.absaetze]
    const neueLeitsaetze = [...entwurf.leitsaetze]
    for (const { nr, text, leitsatz } of ergebnis) {
      const index = nr - 1
      if (index < 0 || index >= neueAbsaetze.length || !text?.trim()) continue
      if (!(index in markiert)) continue
      if (sicherung[index] === undefined) {
        sicherung[index] = neueAbsaetze[index]
        sicherungLeit[index] = neueLeitsaetze[index] ?? ''
      }
      neueAbsaetze[index] = text.trim()
      if (leitsatz?.trim()) neueLeitsaetze[index] = leitsatz.trim()
    }
    setEntwurf((alt) => ({ ...alt, absaetze: neueAbsaetze, leitsaetze: neueLeitsaetze }))
    setVorherLeit(sicherungLeit)
    setVorher(sicherung)
    setMarkiert({})
  }

  function rueckgaengig(index: number) {
    absatzText(index, vorher[index])
    setEntwurf((alt) => ({ ...alt, leitsaetze: alt.leitsaetze.map((l, i) => (i === index ? (vorherLeit[index] ?? l) : l)) }))
    setVorher((alt) => {
      const neu = { ...alt }
      delete neu[index]
      return neu
    })
  }

  async function speichern() {
    setSpeichert(true)
    const ok = await onSpeichern(teile)
    setSpeichert(false)
    if (ok) setVorher({})
  }

  /** Änderungen von Hand zuerst speichern – die KI überarbeitet den gespeicherten Stand. */
  async function ganzNeuSchreiben(kreativitaet: Kreativitaet, wuensche: string) {
    if (gesperrt) return
    // Vor dem ersten await, sonst blockiert der Browser den Ton (kein Klick mehr in der Aufrufkette).
    starteMaschinenTon()
    if (geaendert) {
      setSpeichert(true)
      const ok = await onSpeichern(teile)
      setSpeichert(false)
      if (!ok) {
        stoppeMaschinenTon()
        return
      }
    }
    onNeuSchreiben(kreativitaet, wuensche)
  }

  const notizen = Boolean(plan?.zuordnung?.length || floskeln.length)
  return (
    <section id="anschreiben" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Anschreiben</h2>
          <p className="text-sm text-gray-600">
            {vorschau ? 'Hier siehst du den aktuellen Entwurf im A4-Format, auch vor dem Speichern.' : 'Schreib direkt ins Blatt. Für einzelne Absätze kannst du Änderungsvorschläge anfordern.'}
          </p>
        </div>
        <span className={`text-sm ${woerter > 320 ? 'font-medium text-amber-800' : 'text-gray-500'}`}>
          {woerter} Wörter im Haupttext{zuLang ? '' : ' · passt auf eine Seite'}
        </span>
      </div>
      <button type="button" className="min-h-11 rounded-md border border-petrol px-4 text-sm font-medium text-petrol hover:bg-petrol-hell" onClick={() => setVorschau(!vorschau)}>
        {vorschau ? 'Zurück zum Schreiben' : 'A4-Vorschau öffnen'}
      </button>
      {zuLang && (
        <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Der Text passt nicht mehr auf eine Seite. Kürz einen Absatz, sonst läuft er im PDF in die Fußzeile.
        </p>
      )}
      {unterschrift === null && <p className="text-xs text-gray-600">Noch ohne Unterschrift. Du kannst sie weiter unten auf dieser Seite zeichnen oder als Bild hinterlegen.</p>}

      {/* Der Schreibtisch: links das Blatt, rechts die Randnotizen. */}
      <div className="schreibtisch">
        <div className={notizen && !vorschau ? 'grid gap-6 xl:grid-cols-[minmax(0,1fr)_17rem]' : ''}>
          <div className="relative min-w-0">
            <fieldset hidden={vorschau} disabled={gesperrt} className="blatt brief-entwurf" lang="de" style={briefStil(brief.gestaltung)}>
              <p className="blatt-datum">{brief.datum}</p>
              <textarea aria-label="Betreff" rows={1} className="blatt-feld blatt-betreff" value={entwurf.betreff} onChange={(e) => feld('betreff', e.target.value)} />
              <input aria-label="Anrede" className="blatt-feld blatt-zeile" value={entwurf.anrede} onChange={(e) => feld('anrede', e.target.value)} />

              <div>
                {entwurf.absaetze.map((absatz, index) => (
                  <AbsatzBlock
                    key={index}
                    nr={index + 1}
                    leitsatz={entwurf.leitsaetze[index]}
                    text={absatz}
                    onText={(t) => absatzText(index, t)}
                    markiert={index in markiert}
                    onMarkieren={(an) => markieren(index, an)}
                    wunsch={markiert[index] ?? ''}
                    onWunsch={(w) => setMarkiert((alt) => ({ ...alt, [index]: w }))}
                    arbeitet={kiArbeitet && index in markiert}
                    vorher={vorher[index]}
                    onRueckgaengig={() => rueckgaengig(index)}
                    hervorgehoben={notizImBlick === index + 1}
                    belegt={(gespeichert.abdeckung ?? []).filter((eintrag) => eintrag.absatz === index + 1).length}
                    onZeigen={(an) => setAbsatzImBlick(an ? index + 1 : null)}
                  />
                ))}
              </div>

              <textarea aria-label="Schlusssatz" rows={1} className="blatt-feld blatt-zeile" value={entwurf.schlusssatz} onChange={(e) => feld('schlusssatz', e.target.value)} />
              <input aria-label="Grußformel" className="blatt-feld" value={entwurf.grussformel} onChange={(e) => feld('grussformel', e.target.value)} />
              {unterschrift && (
                <img src={unterschrift.url} alt="Deine Unterschrift" className="blatt-unterschrift" style={{ width: `${unterschrift.breiteCm}cm`, height: `${unterschrift.hoeheCm}cm` }} />
              )}
              <input
                aria-label="Name unter dem Gruß"
                className={`blatt-feld ${unterschrift ? 'blatt-name-mit-unterschrift' : 'blatt-name'}`}
                value={entwurf.absender_name}
                onChange={(e) => feld('absender_name', e.target.value)}
              />
              {/* Fußzeile wie im PDF. Sie kommt aus dem Lebenslauf-Profil und wird dort geändert. */}
              <div className="brief-fuss" title="Kommt aus deinem Lebenslauf-Profil">
                <p className="brief-fuss-name">{brief.fussName}</p>
                <p>{brief.fussKontakt}</p>
              </div>
            </fieldset>
            <BriefMass sichtbar={vorschau} brief={brief} unterschrift={unterschrift ?? null} onZuLang={setZuLang} />
          </div>

          <div hidden={!notizen || vorschau} className="space-y-5">
            <Randnotizen
              plan={plan ?? null}
              teile={gespeichert}
              floskeln={floskeln}
              absatzImBlick={absatzImBlick}
              onZeigen={setNotizImBlick}
              onZumPruefen={() => onZumPruefen?.()}
            />
          </div>
        </div>
      </div>

      {anzahlMarkiert > 0 && (
        <div className="sticky bottom-2 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-petrol-rand bg-white p-3 shadow-md">
          {kiArbeitet ? (
            <span className="flex items-center gap-2 text-sm text-petrol" role="status">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-petrol border-t-transparent" />
              <span className="text-schimmer">{anzahlMarkiert === 1 ? 'Absatz wird' : `${anzahlMarkiert} Absätze werden`} überarbeitet …</span>
            </span>
          ) : (
            <>
              <span className="text-sm">{anzahlMarkiert === 1 ? '1 Absatz' : `${anzahlMarkiert} Absätze`} markiert</span>
              <button type="button" onClick={markierteUmschreiben} disabled={gesperrt} className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel">
                Auswahl überarbeiten
              </button>
              <button type="button" onClick={() => setMarkiert({})} className="text-sm underline">
                Auswahl aufheben
              </button>
            </>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={speichern}
          disabled={!geaendert || speichert || gesperrt}
          className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
        >
          {speichert ? 'Wird gespeichert …' : geaendert ? 'Anschreiben speichern' : 'Gespeichert'}
        </button>
        {geaendert && !speichert && (
          <>
            <span className="text-sm text-gray-500">Ungespeicherte Änderungen</span>
            <button
              type="button"
              disabled={gesperrt}
              onClick={() => {
                if (!window.confirm('Deine ungespeicherten Änderungen am Anschreiben verwerfen?')) return
                setEntwurf(zuEntwurf(gespeichert))
                setVorher({})
                setMarkiert({})
              }}
              className="text-sm underline"
            >
              Verwerfen
            </button>
          </>
        )}
        {!geaendert && onVorherigeWiederherstellen && (
          <button type="button" disabled={gesperrt} onClick={onVorherigeWiederherstellen} className="text-sm underline">
            Vorherige Fassung wiederherstellen
          </button>
        )}
      </div>

      <div id="neu-schreiben">
        <fieldset disabled={gesperrt}>
          <NeuSchreibenKasten startKreativitaet={startKreativitaet} laeuft={neuSchreibtGerade} onStart={ganzNeuSchreiben} />
        </fieldset>
      </div>
    </section>
  )
}
