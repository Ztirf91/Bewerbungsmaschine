import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { formatiereDatum, heuteIso } from '../lib/datum'
import { KANAL_WERTE, STATUS_WERTE, type BewerbungStatus, type FruehereBewerbung, type Idee, type Kanal } from '../types'
import { trageBewerbungEin, type Eintrag } from './eintragen'

const feld = 'w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm focus:border-petrol focus:outline-none'

function leer(pfade: Idee[]): Eintrag {
  return {
    firma: '',
    stelle: '',
    ort: '',
    job_url: '',
    job_text: '',
    status: 'Beworben',
    beworben_am: heuteIso(),
    bewerbungsfrist: '',
    kanal: '',
    interview_termin: '',
    notizen: '',
    pfad_id: pfade.length === 1 ? pfade[0]!.id : '',
  }
}

interface Props {
  pfade: Idee[]
  /** Nach dem Eintragen lädt der Tracker die Liste neu. */
  onEingetragen: (id: string) => void
  onAbbrechen: () => void
  onNichtAngemeldet: () => void
}

/**
 * Eine Bewerbung von Hand eintragen: für alles, was außerhalb der App abgeschickt wurde.
 * Pflicht sind nur Firma und Stelle. Ein Anschreiben entsteht dabei nicht.
 */
export function EintragFormular({ pfade, onEingetragen, onAbbrechen, onNichtAngemeldet }: Props) {
  const [werte, setWerte] = useState<Eintrag>(() => leer(pfade))
  const [mehr, setMehr] = useState(false)
  const [sendet, setSendet] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [duplikat, setDuplikat] = useState<FruehereBewerbung | null>(null)

  function setze<K extends keyof Eintrag>(name: K, wert: Eintrag[K]) {
    setWerte((alt) => ({ ...alt, [name]: wert }))
  }

  async function absenden(trotzDuplikat: boolean) {
    if (!werte.firma.trim() || !werte.stelle.trim()) {
      setFehler('Firma und Stelle braucht es mindestens.')
      return
    }
    if (werte.job_url.trim() && !/^https?:\/\//i.test(werte.job_url.trim())) {
      setFehler('Der Link zur Anzeige muss mit http:// oder https:// beginnen.')
      return
    }
    setSendet(true)
    setFehler(null)
    setDuplikat(null)
    // Bei einem Entwurf gibt es noch kein Datum, an dem beworben wurde.
    const ergebnis = await trageBewerbungEin({ ...werte, beworben_am: werte.status === 'Entwurf' ? '' : werte.beworben_am }, trotzDuplikat)
    setSendet(false)
    if (ergebnis.art === 'ok') onEingetragen(ergebnis.id)
    else if (ergebnis.art === 'duplikat') setDuplikat(ergebnis.frueher)
    else if (ergebnis.art === 'nicht_angemeldet') onNichtAngemeldet()
    else setFehler(ergebnis.text)
  }

  function abschicken(event: FormEvent) {
    event.preventDefault()
    void absenden(false)
  }

  return (
    <form onSubmit={abschicken} className="space-y-3 rounded-xl border border-petrol-rand bg-petrol-hell/30 p-4">
      <div>
        <h2 className="text-lg font-semibold">Bewerbung von Hand eintragen</h2>
        <p className="mt-1 text-sm text-gray-600">
          Für Bewerbungen, die du woanders abgeschickt hast: per Mail, im Portal einer Firma, persönlich. Nur Firma und
          Stelle sind Pflicht. Ein Anschreiben entsteht dabei nicht.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Firma</span>
          <input value={werte.firma} onChange={(e) => setze('firma', e.target.value)} className={feld} required autoFocus />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Stelle</span>
          <input value={werte.stelle} onChange={(e) => setze('stelle', e.target.value)} className={feld} required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Status</span>
          <select value={werte.status} onChange={(e) => setze('status', e.target.value as BewerbungStatus)} className={feld}>
            {STATUS_WERTE.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
        {werte.status !== 'Entwurf' && (
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Beworben am</span>
            <input type="date" value={werte.beworben_am} max={heuteIso()} onChange={(e) => setze('beworben_am', e.target.value)} className={feld} />
          </label>
        )}
        {pfade.length > 0 && (
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Pfad</span>
            <select value={werte.pfad_id} onChange={(e) => setze('pfad_id', e.target.value)} className={feld}>
              <option value="">Kein Pfad</option>
              {pfade.map((pfad) => (
                <option key={pfad.id} value={pfad.id}>
                  {pfad.titel}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {mehr ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Ort</span>
            <input value={werte.ort} onChange={(e) => setze('ort', e.target.value)} className={feld} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Kanal</span>
            <select value={werte.kanal} onChange={(e) => setze('kanal', e.target.value as Kanal | '')} className={feld}>
              <option value="">–</option>
              {KANAL_WERTE.map((kanal) => (
                <option key={kanal}>{kanal}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block font-medium">Link zur Anzeige</span>
            <input type="url" inputMode="url" placeholder="https://…" value={werte.job_url} onChange={(e) => setze('job_url', e.target.value)} className={feld} />
          </label>
          {werte.status === 'Entwurf' && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Bewerbungsfrist</span>
              <input type="date" value={werte.bewerbungsfrist} onChange={(e) => setze('bewerbungsfrist', e.target.value)} className={feld} />
            </label>
          )}
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Gesprächstermin</span>
            <input type="datetime-local" value={werte.interview_termin} onChange={(e) => setze('interview_termin', e.target.value)} className={feld} />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block font-medium">Text der Anzeige</span>
            <textarea value={werte.job_text} onChange={(e) => setze('job_text', e.target.value)} rows={4} className={feld} />
            <span className="mt-1 block text-xs text-gray-500">Lohnt sich, wenn ein Gespräch ansteht: Die Vorbereitung und das Probegespräch brauchen ihn.</span>
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block font-medium">Notizen</span>
            <textarea value={werte.notizen} onChange={(e) => setze('notizen', e.target.value)} rows={2} className={feld} />
          </label>
        </div>
      ) : (
        <button type="button" onClick={() => setMehr(true)} className="text-sm font-medium text-petrol underline">
          Mehr angeben: Ort, Link, Anzeigentext, Termin, Notizen
        </button>
      )}

      {fehler && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-900">
          {fehler}
        </p>
      )}

      {duplikat && (
        <div role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <p className="font-medium">Für diese Stelle gibt es schon einen Eintrag.</p>
          <p className="mt-1">
            {duplikat.firma} · {duplikat.stelle} · angelegt am {formatiereDatum(duplikat.erstellt_am)} · Status {duplikat.status}
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link to={`/bewerbung/${duplikat.id}`} className="font-medium underline">
              Zum bestehenden Eintrag
            </Link>
            <button type="button" onClick={() => void absenden(true)} disabled={sendet} className="font-medium underline disabled:opacity-50">
              Trotzdem eintragen
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={sendet} className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50">
          {sendet ? 'Wird eingetragen …' : 'Eintragen'}
        </button>
        <button type="button" onClick={onAbbrechen} disabled={sendet} className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50">
          Abbrechen
        </button>
      </div>
    </form>
  )
}
