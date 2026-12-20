import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { PassungsKennzeichen } from '../components/Passung'
import { StatusAuswahl } from '../components/StatusAuswahl'
import { formatiereDatum, istUeberfaellig } from '../lib/datum'
import { ladePfade } from '../coach/daten'
import { aendereStatus, ladeBewerbungen, setzePfad } from '../lib/supabase'
import { STATUS_WERTE, type BewerbungKurz, type BewerbungStatus, type Idee } from '../types'

type Filter = BewerbungStatus | 'Alle'
/** Eine Pfad-id, „alle“ oder „ohne“ (Bewerbungen, die zu keinem Pfad gehören). */
type PfadFilter = string

/**
 * Sortierung: zuerst nach dem Datum des nächsten Schritts (früheste oben),
 * Bewerbungen ohne nächsten Schritt danach, dort die neuesten zuerst.
 */
function sortiere(a: BewerbungKurz, b: BewerbungKurz): number {
  const schrittA = a.naechster_schritt_am
  const schrittB = b.naechster_schritt_am
  if (schrittA && schrittB && schrittA !== schrittB) return schrittA < schrittB ? -1 : 1
  if (schrittA && !schrittB) return -1
  if (!schrittA && schrittB) return 1
  return b.erstellt_am.localeCompare(a.erstellt_am)
}

export function TrackerPage() {
  const [bewerbungen, setBewerbungen] = useState<BewerbungKurz[]>([])
  const [laedt, setLaedt] = useState(true)
  /** Liste kam gar nicht erst an – dann zeigen wir keinen „leeren“ Tracker, sondern den Fehler. */
  const [ladeFehler, setLadeFehler] = useState(false)
  /** Fehler bei einer Aktion (Status ändern) – die Liste bleibt sichtbar. */
  const [fehler, setFehler] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('Alle')
  const [pfadFilter, setPfadFilter] = useState<PfadFilter>('alle')
  const [pfade, setPfade] = useState<Idee[]>([])
  const [speichertId, setSpeichertId] = useState<string | null>(null)

  useEffect(() => {
    let abgebrochen = false
    Promise.all([ladeBewerbungen(), ladePfade()]).then(([{ bewerbungen, error }, { pfade: geladen }]) => {
      if (abgebrochen) return
      if (error) setLadeFehler(true)
      else setBewerbungen(bewerbungen)
      setPfade(geladen)
      setLaedt(false)
    })
    return () => {
      abgebrochen = true
    }
  }, [])

  // useMemo: Filtern und Sortieren nur neu rechnen, wenn sich Liste oder Filter ändern.
  const sichtbar = useMemo(
    () =>
      bewerbungen
        .filter((b) => filter === 'Alle' || b.status === filter)
        .filter((b) => pfadFilter === 'alle' || (pfadFilter === 'ohne' ? !b.pfad_id : b.pfad_id === pfadFilter))
        .sort(sortiere),
    [bewerbungen, filter, pfadFilter],
  )

  const anzahlJeStatus = useMemo(() => {
    const anzahl: Partial<Record<BewerbungStatus, number>> = {}
    for (const b of bewerbungen) anzahl[b.status] = (anzahl[b.status] ?? 0) + 1
    return anzahl
  }, [bewerbungen])

  async function statusAendern(id: string, status: BewerbungStatus) {
    setSpeichertId(id)
    setFehler(null)
    const { bewerbung, error } = await aendereStatus(id, status)
    setSpeichertId(null)
    if (error || !bewerbung) {
      setFehler(
        'Der Status konnte nicht gespeichert werden. Vermutlich war die Internetverbindung kurz weg oder die Anmeldung ist abgelaufen. Bitte noch einmal versuchen, sonst die Seite neu laden.',
      )
      return
    }
    // Zeile durch die Antwort der Datenbank ersetzen – so erscheint auch das vom Trigger gesetzte beworben_am.
    setBewerbungen((liste) => liste.map((b) => (b.id === id ? bewerbung : b)))
  }

  async function pfadAendern(id: string, pfadId: string | null) {
    setSpeichertId(id)
    setFehler(null)
    const { error } = await setzePfad(id, pfadId)
    setSpeichertId(null)
    if (error) {
      setFehler(
        'Der Pfad konnte nicht gespeichert werden. Vermutlich war die Internetverbindung kurz weg oder die Anmeldung ist abgelaufen. Bitte noch einmal versuchen.',
      )
      return
    }
    setBewerbungen((liste) => liste.map((b) => (b.id === id ? { ...b, pfad_id: pfadId } : b)))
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

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Meine Bewerbungen</h1>
        <Link to="/neu" className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel">
          Neue Bewerbung
        </Link>
      </div>

      {fehler && <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{fehler}</p>}

      {bewerbungen.length === 0 ? (
        <LeererZustand />
      ) : (
        <>
          <FilterLeiste
            filter={filter}
            onFilter={setFilter}
            gesamt={bewerbungen.length}
            anzahlJeStatus={anzahlJeStatus}
          />

          {pfade.length > 0 && (
            <PfadLeiste pfade={pfade} filter={pfadFilter} onFilter={setPfadFilter} bewerbungen={bewerbungen} />
          )}

          {sichtbar.length === 0 ? (
            <p className="text-gray-600">Keine Bewerbungen mit dieser Auswahl.</p>
          ) : (
            <>
              <BewerbungTabelle
                bewerbungen={sichtbar}
                onStatus={statusAendern}
                speichertId={speichertId}
                pfade={pfade}
                onPfad={pfadAendern}
              />
              <BewerbungKarten
                bewerbungen={sichtbar}
                onStatus={statusAendern}
                speichertId={speichertId}
                pfade={pfade}
                onPfad={pfadAendern}
              />
            </>
          )}
        </>
      )}
    </section>
  )
}

function LeererZustand() {
  return (
    <div className="rounded-lg border border-dashed border-gray-300 bg-white p-8 text-center">
      <p className="mb-2 font-medium">Noch keine Bewerbungen</p>
      <p className="text-sm text-gray-600">
        Hinterlege zuerst deinen <Link to="/lebenslauf" className="text-petrol underline">Lebenslauf</Link>. Danach
        legst du unter <Link to="/neu" className="text-petrol underline">Neue Bewerbung</Link> deinen ersten Entwurf an.
      </p>
    </div>
  )
}

interface FilterLeisteProps {
  filter: Filter
  onFilter: (filter: Filter) => void
  gesamt: number
  anzahlJeStatus: Partial<Record<BewerbungStatus, number>>
}

function FilterLeiste({ filter, onFilter, gesamt, anzahlJeStatus }: FilterLeisteProps) {
  const optionen: { wert: Filter; anzahl: number }[] = [
    { wert: 'Alle', anzahl: gesamt },
    ...STATUS_WERTE.map((status) => ({ wert: status, anzahl: anzahlJeStatus[status] ?? 0 })),
  ]
  return (
    <div className="mb-4 flex flex-wrap gap-1" role="group" aria-label="Nach Status filtern">
      {optionen.map(({ wert, anzahl }) => (
        <button
          key={wert}
          type="button"
          onClick={() => onFilter(wert)}
          aria-pressed={filter === wert}
          className={[
            'rounded-full border px-3 py-1 text-sm',
            filter === wert
              ? 'border-petrol bg-petrol text-white'
              : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-100',
          ].join(' ')}
        >
          {wert} <span className="opacity-70">({anzahl})</span>
        </button>
      ))}
    </div>
  )
}

/** Zweite Filterzeile: nach Pfad aus dem Karrierecoach. Erscheint erst, wenn es Pfade gibt. */
function PfadLeiste({
  pfade,
  filter,
  onFilter,
  bewerbungen,
}: {
  pfade: Idee[]
  filter: PfadFilter
  onFilter: (filter: PfadFilter) => void
  bewerbungen: BewerbungKurz[]
}) {
  const optionen = [
    { wert: 'alle', name: 'Alle Pfade', anzahl: bewerbungen.length },
    ...pfade.map((pfad) => ({
      wert: pfad.id,
      name: pfad.titel,
      anzahl: bewerbungen.filter((b) => b.pfad_id === pfad.id).length,
    })),
    { wert: 'ohne', name: 'Ohne Pfad', anzahl: bewerbungen.filter((b) => !b.pfad_id).length },
  ]
  return (
    <div className="mb-4 flex flex-wrap gap-1" role="group" aria-label="Nach Pfad filtern">
      {optionen.map(({ wert, name, anzahl }) => (
        <button
          key={wert}
          type="button"
          onClick={() => onFilter(wert)}
          aria-pressed={filter === wert}
          className={[
            'max-w-full truncate rounded-full border px-3 py-1 text-sm',
            filter === wert
              ? 'border-petrol-dunkel bg-petrol-hell text-petrol-dunkel'
              : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-100',
          ].join(' ')}
        >
          {name} <span className="opacity-70">({anzahl})</span>
        </button>
      ))}
    </div>
  )
}

interface ListeProps {
  bewerbungen: BewerbungKurz[]
  onStatus: (id: string, status: BewerbungStatus) => void
  speichertId: string | null
  pfade: Idee[]
  onPfad: (id: string, pfadId: string | null) => void
}

/** Zuordnung zum Pfad direkt in der Liste. Ein früherer, inzwischen beendeter Pfad bleibt als Eintrag wählbar. */
function PfadAuswahl({ bewerbung, pfade, onPfad, gesperrt }: { bewerbung: BewerbungKurz; pfade: Idee[]; onPfad: ListeProps['onPfad']; gesperrt: boolean }) {
  const wert = bewerbung.pfad_id ?? ''
  return (
    <select
      value={wert}
      onChange={(e) => onPfad(bewerbung.id, e.target.value || null)}
      disabled={gesperrt}
      aria-label={`Pfad für ${bewerbung.firma}`}
      className="max-w-40 rounded-md border border-gray-300 bg-white px-2 py-1 text-sm disabled:opacity-50"
    >
      <option value="">–</option>
      {pfade.map((pfad) => (
        <option key={pfad.id} value={pfad.id}>
          {pfad.titel}
        </option>
      ))}
      {wert && !pfade.some((pfad) => pfad.id === wert) && <option value={wert}>Früherer Pfad</option>}
    </select>
  )
}

function NaechsterSchritt({ bewerbung }: { bewerbung: BewerbungKurz }) {
  if (!bewerbung.naechster_schritt && !bewerbung.naechster_schritt_am) return <span className="text-gray-400">–</span>
  const ueberfaellig = istUeberfaellig(bewerbung.naechster_schritt_am)
  return (
    <span className={ueberfaellig ? 'font-medium text-red-700' : ''}>
      {bewerbung.naechster_schritt ?? 'Nächster Schritt'}
      {bewerbung.naechster_schritt_am && ` · ${formatiereDatum(bewerbung.naechster_schritt_am)}`}
      {ueberfaellig && ' (überfällig)'}
    </span>
  )
}

/** Ab 768 px Breite: Tabelle */
function BewerbungTabelle({ bewerbungen, onStatus, speichertId, pfade, onPfad }: ListeProps) {
  return (
    <div className="hidden overflow-x-auto rounded-lg border border-gray-200 bg-white md:block">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
          <tr>
            <th className="px-3 py-2 font-medium">Firma / Stelle</th>
            <th className="px-3 py-2 font-medium">Chancen</th>
            <th className="px-3 py-2 font-medium">Status</th>
            {pfade.length > 0 && <th className="px-3 py-2 font-medium">Pfad</th>}
            <th className="px-3 py-2 font-medium">Erstellt</th>
            <th className="px-3 py-2 font-medium">Beworben</th>
            <th className="px-3 py-2 font-medium">Nächster Schritt</th>
            <th className="px-3 py-2 font-medium">Frist</th>
          </tr>
        </thead>
        <tbody>
          {bewerbungen.map((b) => (
            <tr key={b.id} className="border-b border-gray-100 last:border-0">
              <td className="px-3 py-2">
                <Link to={`/bewerbung/${b.id}`} className="font-medium text-petrol hover:underline">
                  {b.firma}
                </Link>
                <div className="text-gray-600">{b.stelle}</div>
              </td>
              <td className="px-3 py-2">
                <PassungsKennzeichen passung={b.passung} />
              </td>
              <td className="px-3 py-2">
                <StatusAuswahl
                  wert={b.status}
                  onAendern={(status) => onStatus(b.id, status)}
                  gesperrt={speichertId === b.id}
                  beschriftung={`Status für ${b.firma}`}
                />
              </td>
              {pfade.length > 0 && (
                <td className="px-3 py-2">
                  <PfadAuswahl bewerbung={b} pfade={pfade} onPfad={onPfad} gesperrt={speichertId === b.id} />
                </td>
              )}
              <td className="px-3 py-2 whitespace-nowrap">{formatiereDatum(b.erstellt_am)}</td>
              <td className="px-3 py-2 whitespace-nowrap">{formatiereDatum(b.beworben_am)}</td>
              <td className="px-3 py-2">
                <NaechsterSchritt bewerbung={b} />
              </td>
              <td className="px-3 py-2 whitespace-nowrap">{formatiereDatum(b.bewerbungsfrist)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Unter 768 px Breite: Karten untereinander */
function BewerbungKarten({ bewerbungen, onStatus, speichertId, pfade, onPfad }: ListeProps) {
  return (
    <ul className="space-y-3 md:hidden">
      {bewerbungen.map((b) => (
        <li key={b.id} className="rounded-lg border border-gray-200 bg-white p-4">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <Link to={`/bewerbung/${b.id}`} className="font-medium text-petrol hover:underline">
                {b.firma}
              </Link>
              <div className="text-sm text-gray-600">{b.stelle}</div>
            </div>
            <StatusAuswahl
              wert={b.status}
              onAendern={(status) => onStatus(b.id, status)}
              gesperrt={speichertId === b.id}
              beschriftung={`Status für ${b.firma}`}
            />
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
            <dt className="text-gray-500">Chancen</dt>
            <dd>
              <PassungsKennzeichen passung={b.passung} />
            </dd>
            {pfade.length > 0 && (
              <>
                <dt className="text-gray-500">Pfad</dt>
                <dd>
                  <PfadAuswahl bewerbung={b} pfade={pfade} onPfad={onPfad} gesperrt={speichertId === b.id} />
                </dd>
              </>
            )}
            <dt className="text-gray-500">Erstellt</dt>
            <dd>{formatiereDatum(b.erstellt_am)}</dd>
            <dt className="text-gray-500">Beworben</dt>
            <dd>{formatiereDatum(b.beworben_am)}</dd>
            <dt className="text-gray-500">Frist</dt>
            <dd>{formatiereDatum(b.bewerbungsfrist)}</dd>
            <dt className="text-gray-500">Nächster Schritt</dt>
            <dd>
              <NaechsterSchritt bewerbung={b} />
            </dd>
          </dl>
        </li>
      ))}
    </ul>
  )
}
