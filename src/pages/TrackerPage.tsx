import { CalendarDays, Check, Columns3, List, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ladePfade } from '../coach/daten'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { PassungsKennzeichen } from '../components/Passung'
import { StatusAuswahl } from '../components/StatusAuswahl'
import { datumInTagen, formatiereDatum, formatiereDatumZeit, istUeberfaellig } from '../lib/datum'
import { abmelden, aendereStatus, ladeBewerbungen, loescheBewerbungen, setzeNaechstenSchritt, setzePfad } from '../lib/supabase'
import { EintragFormular } from '../tracker/EintragFormular'
import { AKTIV, aufgaben, kennzahlen, standText, type Aufgabe } from '../tracker/auswertung'
import { STATUS_WERTE, type BewerbungKurz, type BewerbungStatus, type Idee } from '../types'

type StatusFilter = BewerbungStatus | 'Alle' | 'Aktiv'
/** Eine Pfad-id, „alle“ oder „ohne“ (Bewerbungen, die zu keinem Pfad gehören). */
type PfadFilter = string
type Ansicht = 'liste' | 'board'
type Sortierung = 'schritt' | 'neu' | 'firma'

const ANSICHT_SCHLUESSEL = 'tracker-ansicht'
const SPEICHER_FEHLER =
  'Das konnte nicht gespeichert werden. Vermutlich war die Internetverbindung kurz weg oder die Anmeldung ist abgelaufen. Bitte noch einmal versuchen, sonst die Seite neu laden.'

const feld = 'min-h-11 max-w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm focus:border-petrol focus:outline-none disabled:opacity-50'
const leiserKnopf = 'inline-flex min-h-11 items-center justify-center rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50'

const SPALTEN_FARBE: Record<BewerbungStatus, string> = {
  Entwurf: 'border-t-gray-400',
  Beworben: 'border-t-petrol',
  Interview: 'border-t-amber-400',
  Zusage: 'border-t-green-500',
  Absage: 'border-t-red-400',
  Zurückgezogen: 'border-t-gray-300',
}

function sortiere(art: Sortierung) {
  return (a: BewerbungKurz, b: BewerbungKurz): number => {
    if (art === 'firma') return a.firma.localeCompare(b.firma, 'de')
    if (art === 'schritt') {
      // Früheste nächste Schritte oben, Bewerbungen ohne Schritt danach.
      const schrittA = a.naechster_schritt_am
      const schrittB = b.naechster_schritt_am
      if (schrittA && schrittB && schrittA !== schrittB) return schrittA < schrittB ? -1 : 1
      if (schrittA && !schrittB) return -1
      if (!schrittA && schrittB) return 1
    }
    return b.erstellt_am.localeCompare(a.erstellt_am)
  }
}

function gemerkteAnsicht(): Ansicht {
  try {
    return localStorage.getItem(ANSICHT_SCHLUESSEL) === 'board' ? 'board' : 'liste'
  } catch {
    return 'liste'
  }
}

export function TrackerPage() {
  const [bewerbungen, setBewerbungen] = useState<BewerbungKurz[]>([])
  const [pfade, setPfade] = useState<Idee[]>([])
  const [laedt, setLaedt] = useState(true)
  /** Liste kam gar nicht erst an – dann zeigen wir keinen „leeren“ Tracker, sondern den Fehler. */
  const [ladeFehler, setLadeFehler] = useState(false)
  /** Fehler bei einer Aktion. Die Liste bleibt sichtbar. */
  const [fehler, setFehler] = useState<string | null>(null)
  const [speichertId, setSpeichertId] = useState<string | null>(null)

  const [filter, setFilter] = useState<StatusFilter>('Alle')
  const [pfadFilter, setPfadFilter] = useState<PfadFilter>('alle')
  const [suche, setSuche] = useState('')
  const [sortierung, setSortierung] = useState<Sortierung>('schritt')
  const [ansicht, setAnsicht] = useState<Ansicht>(gemerkteAnsicht)
  const [gewaehlt, setGewaehlt] = useState<Set<string>>(new Set())
  const [loescht, setLoescht] = useState(false)
  const [traegtEin, setTraegtEin] = useState(false)
  const [erfolg, setErfolg] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    let abgebrochen = false
    Promise.all([ladeBewerbungen(), ladePfade()]).then(([{ bewerbungen: geladen, error }, { pfade: geladenePfade }]) => {
      if (abgebrochen) return
      if (error) setLadeFehler(true)
      else setBewerbungen(geladen)
      setPfade(geladenePfade)
      setLaedt(false)
    })
    return () => {
      abgebrochen = true
    }
  }, [])

  const zahlen = useMemo(() => kennzahlen(bewerbungen), [bewerbungen])
  const dran = useMemo(() => aufgaben(bewerbungen), [bewerbungen])

  const sichtbar = useMemo(() => {
    const text = suche.trim().toLowerCase()
    return bewerbungen
      .filter((b) => filter === 'Alle' || (filter === 'Aktiv' ? AKTIV.includes(b.status) : b.status === filter))
      .filter((b) => pfadFilter === 'alle' || (pfadFilter === 'ohne' ? !b.pfad_id : b.pfad_id === pfadFilter))
      .filter((b) => !text || `${b.firma} ${b.stelle} ${b.ort ?? ''}`.toLowerCase().includes(text))
      .sort(sortiere(sortierung))
  }, [bewerbungen, filter, pfadFilter, suche, sortierung])

  const anzahlJeStatus = useMemo(() => {
    const anzahl: Partial<Record<BewerbungStatus, number>> = {}
    for (const b of bewerbungen) anzahl[b.status] = (anzahl[b.status] ?? 0) + 1
    return anzahl
  }, [bewerbungen])

  function filterZuruecksetzen() {
    setFilter('Alle')
    setPfadFilter('alle')
    setSuche('')
  }

  function ansichtSetzen(neu: Ansicht) {
    setAnsicht(neu)
    if (neu === 'board') setGewaehlt(new Set())
    try {
      localStorage.setItem(ANSICHT_SCHLUESSEL, neu)
    } catch {
      // Ohne Speicher gilt die Wahl bis zum Neuladen.
    }
  }

  /** Eine Zeile durch die Antwort der Datenbank ersetzen. So erscheint auch, was Trigger gesetzt haben. */
  function uebernehme(zeile: BewerbungKurz) {
    setBewerbungen((liste) => liste.map((b) => (b.id === zeile.id ? { ...b, ...zeile } : b)))
  }

  async function statusAendern(id: string, status: BewerbungStatus) {
    setSpeichertId(id)
    setFehler(null)
    const { bewerbung, error } = await aendereStatus(id, status)
    setSpeichertId(null)
    if (error || !bewerbung) setFehler(SPEICHER_FEHLER)
    else uebernehme(bewerbung)
  }

  async function schrittSetzen(id: string, schritt: string | null, am: string | null): Promise<boolean> {
    setSpeichertId(id)
    setFehler(null)
    const { bewerbung, error } = await setzeNaechstenSchritt(id, schritt, am)
    setSpeichertId(null)
    if (error || !bewerbung) {
      setFehler(SPEICHER_FEHLER)
      return false
    }
    uebernehme(bewerbung)
    return true
  }

  async function pfadAendern(id: string, pfadId: string | null) {
    setSpeichertId(id)
    setFehler(null)
    const { error } = await setzePfad(id, pfadId)
    setSpeichertId(null)
    if (error) setFehler(SPEICHER_FEHLER)
    else setBewerbungen((liste) => liste.map((b) => (b.id === id ? { ...b, pfad_id: pfadId } : b)))
  }

  async function loeschen(ids: string[]) {
    const namen = bewerbungen.filter((b) => ids.includes(b.id)).map((b) => b.firma)
    const frage =
      ids.length === 1
        ? `Bewerbung bei „${namen[0]}“ wirklich löschen? Anschreiben, Notizen und Verlauf sind danach weg. Das lässt sich nicht rückgängig machen.`
        : `${ids.length} Bewerbungen wirklich löschen (${namen.slice(0, 4).join(', ')}${namen.length > 4 ? ' …' : ''})? Anschreiben, Notizen und Verlauf sind danach weg. Das lässt sich nicht rückgängig machen.`
    if (!window.confirm(frage)) return
    setLoescht(true)
    setFehler(null)
    const { geloescht, error } = await loescheBewerbungen(ids)
    setLoescht(false)
    if (error) {
      setFehler('Löschen hat nicht geklappt. Vermutlich war die Internetverbindung kurz weg oder die Anmeldung ist abgelaufen. Es wurde nichts gelöscht.')
      return
    }
    // Nur entfernen, was die Datenbank wirklich gelöscht hat.
    setBewerbungen((liste) => liste.filter((b) => !geloescht.includes(b.id)))
    setGewaehlt(new Set())
    if (geloescht.length < ids.length) {
      setFehler(
        geloescht.length === 0
          ? 'Es wurde nichts gelöscht. Lade die Liste neu und prüfe, ob du die Einträge bearbeiten kannst.'
          : `${ids.length - geloescht.length} Bewerbungen ließen sich nicht löschen.`,
      )
    }
  }

  /** Nach dem Eintragen von Hand die Liste neu laden: Trigger setzen Datum und Verlauf. */
  async function eingetragen() {
    setTraegtEin(false)
    const { bewerbungen: geladen, error } = await ladeBewerbungen()
    if (error) {
      setFehler('Deine Bewerbung ist gespeichert. Lade die Seite neu, um sie in der Übersicht zu sehen.')
      return
    }
    filterZuruecksetzen()
    setBewerbungen(geladen)
    setFehler(null)
    setErfolg('Bewerbung gespeichert und zur Übersicht hinzugefügt.')
  }

  function wahlUmschalten(id: string) {
    setGewaehlt((alt) => {
      const neu = new Set(alt)
      if (neu.has(id)) neu.delete(id)
      else neu.add(id)
      return neu
    })
  }

  if (laedt) return <Ladehinweis text="Bewerbungen werden geladen …" />
  if (ladeFehler) {
    return (
      <LadeFehler
        titel="Die Bewerbungen konnten nicht geladen werden."
        text="Vermutlich ist die Internetverbindung unterbrochen oder die Datenbank kurz nicht erreichbar. Deine Daten sind nicht verloren."
      />
    )
  }

  const hatFilter = filter !== 'Alle' || pfadFilter !== 'alle' || !!suche
  const pfadName = (id: string | null | undefined) => pfade.find((pfad) => pfad.id === id)?.titel ?? null
  const gewaehlteSichtbar = sichtbar.filter((b) => gewaehlt.has(b.id)).map((b) => b.id)

  return (
    <section className="min-w-0 space-y-6 wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-titel text-2xl font-bold text-petrol-dunkel">Meine Bewerbungen</h1>
          <p className="mt-1 text-sm text-gray-600">{bewerbungen.length ? 'Plane deine nächsten Schritte und halte den Stand jeder Bewerbung fest.' : 'Hier sammelst du Entwürfe, verschickte Bewerbungen und Termine.'}</p>
        </div>
        {bewerbungen.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Link to="/stellensuche" className={leiserKnopf}>
            Stellen suchen
          </Link>
          <button
            type="button"
            onClick={() => {
              setTraegtEin(true)
              setErfolg(null)
            }}
            disabled={traegtEin}
            className={leiserKnopf}
          >
            Von Hand eintragen
          </button>
          <Link to="/neu" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel">
            <Plus size={17} aria-hidden="true" /> Neue Bewerbung
          </Link>
        </div>
        )}
      </div>

      {fehler && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {fehler}
        </p>
      )}

      {erfolg && !traegtEin && (
        <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-900">
          {erfolg}
        </p>
      )}

      {traegtEin && (
        <EintragFormular
          pfade={pfade}
          onEingetragen={() => void eingetragen()}
          onAbbrechen={() => setTraegtEin(false)}
          onNichtAngemeldet={() => void abmelden().then(() => navigate('/login', { replace: true }))}
        />
      )}

      {bewerbungen.length === 0 ? (
        !traegtEin && <LeererZustand onEintragen={() => setTraegtEin(true)} />
      ) : (
        <>
          <JetztDran aufgaben={dran} speichertId={speichertId} onSchritt={schrittSetzen} />

          <details className="border-y border-tinte/15 text-sm">
            <summary className="py-3 font-medium text-petrol-dunkel">
              Bilanz · {zahlen.aktiv} aktiv · {zahlen.abgeschickt} abgeschickt · {zahlen.antworten} mit Antwort
            </summary>
            <dl className="grid grid-cols-2 gap-4 pb-4 md:grid-cols-4">
              <Kennzahl name="Aktiv" wert={zahlen.aktiv} zusatz="Entwurf, beworben oder im Gespräch" />
              <Kennzahl name="Abgeschickt" wert={zahlen.abgeschickt} zusatz={`von ${bewerbungen.length} Einträgen`} />
              <Kennzahl name="Antworten" wert={zahlen.antworten}
                zusatz={zahlen.abgeschickt < 5 ? 'Einladung, Absage oder Zusage' : `${Math.round((zahlen.antworten / zahlen.abgeschickt) * 100)} % mit Rückmeldung`} />
              <Kennzahl name="Gespräche" wert={zahlen.gespraeche}
                zusatz={zahlen.zusagen > 0 ? `davon ${zahlen.zusagen} Zusage${zahlen.zusagen === 1 ? '' : 'n'}` : 'Einladungen bisher'} />
            </dl>
          </details>

          {/* ---------- Werkzeugleiste ---------- */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Übersicht <span role="status" className="ml-1 text-sm font-medium text-gray-600">{sichtbar.length} von {bewerbungen.length}</span></h2>
              <div className="flex rounded-lg border border-gray-300 bg-white p-0.5" role="group" aria-label="Ansicht">
                {([['liste', 'Liste'], ['board', 'Tafel']] as const).map(([id, name]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => ansichtSetzen(id)}
                    aria-pressed={ansicht === id}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-medium ${ansicht === id ? 'bg-petrol text-white' : 'text-gray-700 hover:bg-gray-50'}`}
                  >
                    {id === 'liste' ? <List size={16} aria-hidden="true" /> : <Columns3 size={16} aria-hidden="true" />}
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="min-w-0 basis-full text-sm font-medium sm:min-w-48 sm:flex-1">
                Bewerbungen durchsuchen
                <input type="search" value={suche} onChange={(event) => setSuche(event.target.value)} placeholder="Firma, Stelle oder Ort" className={`${feld} mt-1 w-full`} />
              </label>
              <label className="min-w-0 flex-auto text-sm font-medium">
                Status
                <select value={filter} onChange={(event) => setFilter(event.target.value as StatusFilter)} className={`${feld} mt-1 block w-full`}>
                  <option value="Alle">Alle ({bewerbungen.length})</option>
                  <option value="Aktiv">Aktiv ({zahlen.aktiv})</option>
                  {STATUS_WERTE.map(status => <option key={status} value={status}>{status} ({anzahlJeStatus[status] ?? 0})</option>)}
                </select>
              </label>
              {pfade.length > 0 && (
                <label className="min-w-0 flex-auto text-sm font-medium sm:max-w-60">
                  Pfad
                  <select value={pfadFilter} onChange={(event) => setPfadFilter(event.target.value)} className={`${feld} mt-1 block w-full`}>
                    <option value="alle">Alle Pfade ({bewerbungen.length})</option>
                    {pfade.map(pfad => <option key={pfad.id} value={pfad.id}>{pfad.titel} ({bewerbungen.filter(b => b.pfad_id === pfad.id).length})</option>)}
                    <option value="ohne">Ohne Pfad ({bewerbungen.filter(b => !b.pfad_id).length})</option>
                  </select>
                </label>
              )}
              <label className="min-w-0 flex-auto text-sm font-medium">
                Sortieren
                <select value={sortierung} onChange={(event) => setSortierung(event.target.value as Sortierung)} className={`${feld} mt-1 block w-full`}>
                  <option value="schritt">Nächster Schritt zuerst</option>
                  <option value="neu">Neueste zuerst</option>
                  <option value="firma">Firma A bis Z</option>
                </select>
              </label>
            </div>
            {hatFilter && <button type="button" className="min-h-10 text-sm font-medium text-petrol underline" onClick={filterZuruecksetzen}>Alle Filter zurücksetzen</button>}
          </div>

          {gewaehlteSichtbar.length > 0 && (
            <div className="sticky top-20 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-petrol bg-petrol-hell px-3 py-2 text-sm shadow md:top-16">
              <span className="font-medium">{gewaehlteSichtbar.length} ausgewählt</span>
              <button type="button" onClick={() => void loeschen(gewaehlteSichtbar)} disabled={loescht} className="rounded-md border border-red-300 bg-white px-3 py-1 font-medium text-red-800 hover:bg-red-50 disabled:opacity-50">
                {loescht ? 'Wird gelöscht …' : 'Löschen'}
              </button>
              <button type="button" onClick={() => setGewaehlt(new Set())} className="underline">
                Auswahl aufheben
              </button>
            </div>
          )}

          {sichtbar.length === 0 ? (
            <p className="border-l-2 border-orange py-2 pl-4 text-sm text-gray-700">Keine Bewerbung passt zur Auswahl. Ändere die Suche oder setze die Filter zurück.</p>
          ) : ansicht === 'board' ? (
            <Tafel bewerbungen={sichtbar} onStatus={statusAendern} speichertId={speichertId} pfadName={pfadName} />
          ) : (
            <>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    className="size-4 accent-petrol"
                    checked={gewaehlteSichtbar.length === sichtbar.length}
                    onChange={(event) => setGewaehlt(event.target.checked ? new Set(sichtbar.map((b) => b.id)) : new Set())}
                  />
                  {sichtbar.length === 1 ? 'Bewerbung auswählen' : `Alle ${sichtbar.length} auswählen`}
                </label>
              </div>
              <ul className="divide-y divide-tinte/15 border-y border-tinte/15">
                {sichtbar.map((b) => (
                  <Zeile
                    key={b.id}
                    bewerbung={b}
                    pfade={pfade}
                    gewaehlt={gewaehlt.has(b.id)}
                    speichert={speichertId === b.id}
                    onWahl={() => wahlUmschalten(b.id)}
                    onStatus={(status) => void statusAendern(b.id, status)}
                    onPfad={(pfadId) => void pfadAendern(b.id, pfadId)}
                    onSchritt={(schritt, am) => schrittSetzen(b.id, schritt, am)}
                    onLoeschen={() => void loeschen([b.id])}
                  />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  )
}

function LeererZustand({ onEintragen }: { onEintragen: () => void }) {
  return (
    <div className="border-t border-tinte/15 pt-6">
      <h2 className="mb-2 text-xl font-semibold">Noch keine Bewerbung erfasst</h2>
      <p className="max-w-prose leading-relaxed text-gray-700">
        Hinterlege deinen <Link to="/lebenslauf" className="text-petrol underline">Lebenslauf</Link> und such dir eine Stelle aus.
        Wenn du schon eine Anzeige hast, kannst du direkt einen Entwurf anlegen.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link to="/stellensuche" className="inline-flex min-h-11 items-center rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel">Stellen suchen</Link>
        <Link to="/neu" className={leiserKnopf}>Neue Bewerbung</Link>
      </div>
      <p className="mt-4 text-sm text-gray-700">
        Schon woanders beworben?{' '}
        <button type="button" className="min-h-11 font-medium text-petrol underline" onClick={onEintragen}>Von Hand eintragen</button>
      </p>
    </div>
  )
}

function Kennzahl({ name, wert, zusatz }: { name: string; wert: number; zusatz: string }) {
  return (
    <div>
      <dt className="text-sm text-gray-700">{name}</dt>
      <dd className="text-2xl font-semibold text-petrol-dunkel">{wert}</dd>
      <dd className="text-sm text-gray-600">{zusatz}</dd>
    </div>
  )
}

/** Was jetzt Aufmerksamkeit braucht. Die ersten drei Aufgaben sind sofort sichtbar. */
function JetztDran({
  aufgaben: liste,
  speichertId,
  onSchritt,
}: {
  aufgaben: Aufgabe[]
  speichertId: string | null
  onSchritt: (id: string, schritt: string | null, am: string | null) => Promise<boolean>
}) {
  const [alle, setAlle] = useState(false)
  if (liste.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-petrol-dunkel">
        <Check size={18} aria-hidden="true" /> Aktuell steht keine Aufgabe an.
      </p>
    )
  }
  return (
    <div className="border-l-2 border-orange bg-creme/60 p-4">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays size={18} aria-hidden="true" /> Jetzt dran ({liste.length})</h2>
      <ul className="mt-2 divide-y divide-orange/20">
        {(alle ? liste : liste.slice(0, 3)).map(({ bewerbung, art, text }) => (
          <li key={bewerbung.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
            <div className="min-w-0">
              <Link to={`/bewerbung/${bewerbung.id}`} className="font-medium text-petrol-dunkel hover:underline">
                {bewerbung.firma}
              </Link>
              <span className="text-gray-600"> · {bewerbung.stelle}</span>
              <p className="text-gray-800">{text}</p>
            </div>
            <div className="flex min-w-0 flex-wrap gap-2">
              {art === 'gespraech' || art === 'nachbereiten' ? (
                <Link to={`/gespraech?bewerbung=${bewerbung.id}`} className={leiserKnopf}>
                  {art === 'gespraech' ? 'Vorbereiten' : 'Nachbereiten'}
                </Link>
              ) : art === 'schritt' ? (
                <>
                  <button type="button" onClick={() => void onSchritt(bewerbung.id, null, null)} disabled={speichertId === bewerbung.id} className={leiserKnopf}>
                    Erledigt
                  </button>
                  <button
                    type="button"
                    onClick={() => void onSchritt(bewerbung.id, bewerbung.naechster_schritt, datumInTagen(7))}
                    disabled={speichertId === bewerbung.id}
                    className={leiserKnopf}
                  >
                    Um 7 Tage verschieben
                  </button>
                </>
              ) : art === 'nachfassen' ? (
                <>
                  <Link to={`/bewerbung/${bewerbung.id}`} className={leiserKnopf}>
                    Öffnen
                  </Link>
                  <button type="button" onClick={() => void onSchritt(bewerbung.id, 'Nachfassen', datumInTagen(7))} disabled={speichertId === bewerbung.id} className={leiserKnopf}>
                    In 7 Tagen erinnern
                  </button>
                </>
              ) : (
                <Link to={`/bewerbung/${bewerbung.id}`} className={leiserKnopf}>
                  Öffnen
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
      {liste.length > 3 && (
        <button type="button" aria-expanded={alle} onClick={() => setAlle(!alle)} className="min-h-11 text-sm font-medium text-petrol underline">
          {alle ? 'Weniger anzeigen' : `Alle ${liste.length} Aufgaben anzeigen`}
        </button>
      )}
    </div>
  )
}

interface ZeileProps {
  bewerbung: BewerbungKurz
  pfade: Idee[]
  gewaehlt: boolean
  speichert: boolean
  onWahl: () => void
  onStatus: (status: BewerbungStatus) => void
  onPfad: (pfadId: string | null) => void
  onSchritt: (schritt: string | null, am: string | null) => Promise<boolean>
  onLoeschen: () => void
}

function Zeile({ bewerbung: b, pfade, gewaehlt, speichert, onWahl, onStatus, onPfad, onSchritt, onLoeschen }: ZeileProps) {
  const [bearbeitet, setBearbeitet] = useState(false)
  const [schritt, setSchritt] = useState('')
  const [am, setAm] = useState('')
  const ueberfaellig = istUeberfaellig(b.naechster_schritt_am)
  const fristVorbei = b.status === 'Entwurf' && istUeberfaellig(b.bewerbungsfrist)
  const pfadWert = b.pfad_id ?? ''

  function oeffneSchritt() {
    setSchritt(b.naechster_schritt ?? '')
    setAm(b.naechster_schritt_am ?? '')
    setBearbeitet(true)
  }

  async function speichereSchritt(event: FormEvent) {
    event.preventDefault()
    if (await onSchritt(schritt.trim() || null, am || null)) setBearbeitet(false)
  }

  return (
    <li className={`py-4 ${gewaehlt ? 'bg-petrol-hell/50' : 'hover:bg-white'}`}>
      <div className="flex items-start gap-3">
        <input type="checkbox" checked={gewaehlt} onChange={onWahl} aria-label={`${b.firma} auswählen`} className="mt-1 size-5 shrink-0 accent-petrol" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <div className="min-w-0">
              <Link to={`/bewerbung/${b.id}`} className="text-lg font-semibold text-petrol-dunkel hover:underline">
                {b.firma}
              </Link>
              <p className="text-sm text-gray-800">{b.stelle}</p>
            </div>
            <StatusAuswahl wert={b.status} onAendern={onStatus} gesperrt={speichert} beschriftung={`Status für ${b.firma}`} />
          </div>

          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600">
            {b.ort && <span>{b.ort}</span>}
            <span>{standText(b)}</span>
            {b.bewerbungsfrist && (
              <span className={fristVorbei ? 'font-medium text-red-700' : ''}>
                Frist {formatiereDatum(b.bewerbungsfrist)}
                {fristVorbei && ' (abgelaufen)'}
              </span>
            )}
            {b.interview_termin && <span className="font-medium text-amber-900">Gespräch {formatiereDatumZeit(b.interview_termin)}</span>}
            {b.passung && <span className="flex flex-wrap items-center gap-1">Passung <PassungsKennzeichen passung={b.passung} /></span>}
          </p>

          {bearbeitet ? (
            <form onSubmit={(event) => void speichereSchritt(event)} className="flex flex-wrap items-end gap-2 rounded-lg bg-gray-50 p-2">
              <label className="min-w-0 basis-full text-sm sm:min-w-40 sm:flex-1">
                <span className="mb-1 block text-sm font-medium text-gray-600">Nächster Schritt</span>
                <input value={schritt} onChange={(event) => setSchritt(event.target.value)} placeholder="z. B. Nachfassen per Mail" className={`${feld} w-full`} autoFocus />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-sm font-medium text-gray-600">Bis wann</span>
                <input type="date" value={am} onChange={(event) => setAm(event.target.value)} className={feld} />
              </label>
              <button type="submit" disabled={speichert} className="rounded-md bg-petrol px-3 py-1.5 text-sm font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50">
                Speichern
              </button>
              <button type="button" onClick={() => setBearbeitet(false)} className="px-2 py-1.5 text-sm underline">
                Abbrechen
              </button>
            </form>
          ) : (
            <p className="text-sm">
              {b.naechster_schritt || b.naechster_schritt_am ? (
                <>
                  <span className={ueberfaellig ? 'font-medium text-red-700' : 'text-gray-800'}>
                    <span className="font-medium">Nächster Schritt: </span>
                    {b.naechster_schritt ?? 'ohne Text'}
                    {b.naechster_schritt_am && ` · ${formatiereDatum(b.naechster_schritt_am)}`}
                    {ueberfaellig && ' (überfällig)'}
                  </span>{' '}
                  <button type="button" onClick={oeffneSchritt} className="text-petrol underline">
                    ändern
                  </button>{' '}
                  <button type="button" onClick={() => void onSchritt(null, null)} disabled={speichert} className="text-petrol underline disabled:opacity-50">
                    erledigt
                  </button>
                </>
              ) : (
                <button type="button" onClick={oeffneSchritt} className="text-petrol underline">
                  + Nächsten Schritt festlegen
                </button>
              )}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-gray-100 pt-2 text-sm">
            {pfade.length > 0 && (
              <label className="flex items-center gap-1.5 text-gray-600">
                Pfad
                <select
                  value={pfadWert}
                  onChange={(event) => onPfad(event.target.value || null)}
                  disabled={speichert}
                  className="max-w-44 rounded-md border border-gray-300 bg-white px-2 py-1 text-sm disabled:opacity-50"
                >
                  <option value="">–</option>
                  {pfade.map((pfad) => (
                    <option key={pfad.id} value={pfad.id}>
                      {pfad.titel}
                    </option>
                  ))}
                  {pfadWert && !pfade.some((pfad) => pfad.id === pfadWert) && <option value={pfadWert}>Früherer Pfad</option>}
                </select>
              </label>
            )}
            <Link to={`/bewerbung/${b.id}`} className="font-medium text-petrol underline">
              Öffnen
            </Link>
            {(b.status === 'Interview' || b.interview_termin) && (
              <Link to={`/gespraech?bewerbung=${b.id}`} className="font-medium text-petrol underline">
                Gespräch vorbereiten
              </Link>
            )}
            {b.job_url && (
              <a href={b.job_url} target="_blank" rel="noopener noreferrer" className="font-medium text-petrol underline">
                Anzeige ↗
              </a>
            )}
            <button type="button" onClick={onLoeschen} aria-label={`Bewerbung bei ${b.firma} löschen`} className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-gray-700 hover:bg-red-50 hover:text-red-900">
              <Trash2 size={16} aria-hidden="true" /> Löschen
            </button>
          </div>
        </div>
      </div>
    </li>
  )
}

/**
 * Die Tafel: eine Spalte je Status. Eine Karte in eine andere Spalte ziehen ändert den Status.
 * Ohne Maus geht dasselbe über die Auswahl an der Karte.
 */
function Tafel({
  bewerbungen,
  onStatus,
  speichertId,
  pfadName,
}: {
  bewerbungen: BewerbungKurz[]
  onStatus: (id: string, status: BewerbungStatus) => void
  speichertId: string | null
  pfadName: (id: string | null | undefined) => string | null
}) {
  const [ueber, setUeber] = useState<BewerbungStatus | null>(null)

  function fallenLassen(event: DragEvent<HTMLDivElement>, status: BewerbungStatus) {
    event.preventDefault()
    setUeber(null)
    const id = event.dataTransfer.getData('text/plain')
    const karte = bewerbungen.find((b) => b.id === id)
    if (karte && karte.status !== status) onStatus(id, status)
  }

  return (
    <div role="region" aria-label="Bewerbungen nach Status" tabIndex={0} className="flex flex-col gap-3 pb-2 md:flex-row md:overflow-x-auto">
      {STATUS_WERTE.map((status) => {
        const karten = bewerbungen.filter((b) => b.status === status)
        return (
          <div
            key={status}
            onDragOver={(event) => {
              event.preventDefault()
              setUeber(status)
            }}
            onDragLeave={() => setUeber((alt) => (alt === status ? null : alt))}
            onDrop={(event) => fallenLassen(event, status)}
            className={`w-full shrink-0 rounded-lg border border-t-2 bg-gray-50 p-2 md:w-64 ${SPALTEN_FARBE[status]} ${ueber === status ? 'border-petrol bg-petrol-hell/50' : 'border-gray-200'}`}
          >
            <h3 className="mb-2 flex items-baseline justify-between px-1 text-sm font-semibold">
              {status} <span className="font-normal text-gray-500">{karten.length}</span>
            </h3>
            <ul className="space-y-2 md:min-h-16">
              {karten.map((b) => (
                <li
                  key={b.id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData('text/plain', b.id)
                    event.dataTransfer.effectAllowed = 'move'
                  }}
                  className={`cursor-grab rounded-lg border border-gray-200 bg-white p-2.5 text-sm shadow-sm active:cursor-grabbing ${speichertId === b.id ? 'opacity-50' : ''}`}
                >
                  <Link to={`/bewerbung/${b.id}`} className="font-medium text-petrol-dunkel hover:underline">
                    {b.firma}
                  </Link>
                  <p className="text-gray-700">{b.stelle}</p>
                  <p className="mt-1 text-sm text-gray-600">{standText(b)}</p>
                  {b.interview_termin && <p className="mt-1 font-medium">Gespräch {formatiereDatumZeit(b.interview_termin)}</p>}
                  {b.status === 'Entwurf' && b.bewerbungsfrist && <p className="mt-1">Frist {formatiereDatum(b.bewerbungsfrist)}</p>}
                  {pfadName(b.pfad_id) && <p className="mt-1 truncate text-sm text-petrol">{pfadName(b.pfad_id)}</p>}
                  {(b.naechster_schritt || b.naechster_schritt_am) && (
                    <p className={`mt-1 text-sm ${istUeberfaellig(b.naechster_schritt_am) ? 'font-medium text-red-700' : 'text-gray-700'}`}>
                      {b.naechster_schritt ?? 'Nächster Schritt'}
                      {b.naechster_schritt_am && ` · ${formatiereDatum(b.naechster_schritt_am)}`}
                    </p>
                  )}
                  <div className="mt-2">
                    <StatusAuswahl wert={b.status} onAendern={(neu) => onStatus(b.id, neu)} gesperrt={speichertId === b.id} beschriftung={`Status für ${b.firma}`} />
                  </div>
                </li>
              ))}
              {karten.length === 0 && <li className="px-1 text-sm text-gray-600">Keine Einträge</li>}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
