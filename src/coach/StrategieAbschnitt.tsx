import { useEffect, useState } from 'react'
import type { Idee, IdeeAenderung } from '../types'
import { gruppiereIdeen } from './ideen'
import { knopf } from './klassen'
import { IdeenKarte } from './IdeenKarte'

const SCHRITTE = ['Dein Stand wird gelesen …', 'Die Strecken werden geprüft …']

function Fortschritt() {
  const [schritt, setSchritt] = useState(0)

  useEffect(() => {
    const timer = window.setInterval(() => setSchritt((n) => (n + 1) % SCHRITTE.length), 8000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <p aria-live="polite" className="text-sm text-gray-600">
      {SCHRITTE[schritt]}
    </p>
  )
}

interface StrategieAbschnittProps {
  ideen: Idee[]
  onSpeichern: (id: string, aenderung: IdeeAenderung) => void
  /** Ziel direkt als Pfad festlegen. Fehlt, wenn keine weiteren Pfade möglich sind. */
  onFestlegen?: (idee: Idee, aenderung: IdeeAenderung) => void
  onVorschlagen: () => void
  speichertId: string | null
  schlaegtVor: boolean
  kannVorschlagen: boolean
  schonWas: boolean
}

export function StrategieAbschnitt({
  ideen,
  onSpeichern,
  onFestlegen,
  onVorschlagen,
  speichertId,
  schlaegtVor,
  kannVorschlagen,
  schonWas,
}: StrategieAbschnittProps) {
  const gruppen = gruppiereIdeen(ideen)

  return (
    <section id="ziele" className="scroll-mt-24 space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Zielpool</h2>
        <p className="mt-1 text-sm text-gray-600">
          Wo Wollen und Realität sich überschneiden: worin du gut bist und was du gern tust – und was die Welt braucht.
          Mehrere dürfen offen bleiben. Womit du ernst machst, legst du darunter als Pfad fest.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onVorschlagen} disabled={!kannVorschlagen || schlaegtVor} className={knopf}>
          {schlaegtVor ? 'Wird vorgeschlagen …' : schonWas ? 'Neu vorschlagen' : 'Richtungen vorschlagen'}
        </button>
        {schlaegtVor && <Fortschritt />}
      </div>
      {!kannVorschlagen && !schlaegtVor && (
        <p className="text-sm text-gray-600">Dafür braucht es ein paar Sätze unter „Was du schon kannst“.</p>
      )}

      <IdeenGruppe
        titel="Zielpool"
        leer="Noch nichts angehakt. Hake unten an, was du genauer ansehen willst."
        ideen={gruppen.erforschen}
        kennzeichen={(idee) => (idee.pfad_seit ? (idee.pfad_haupt ? 'Hauptpfad' : 'Pfad') : 'Im Zielpool')}
        onSpeichern={onSpeichern}
        onFestlegen={onFestlegen}
        speichertId={speichertId}
        gesperrt={schlaegtVor}
      />
      <IdeenGruppe
        titel="Neue Vorschläge"
        leer="Noch keine neuen Vorschläge."
        ideen={gruppen.vorschlag}
        onSpeichern={onSpeichern}
        onFestlegen={onFestlegen}
        speichertId={speichertId}
        gesperrt={schlaegtVor}
      />

      <details className="rounded-lg border border-gray-200 bg-white p-4">
        <summary className="cursor-pointer text-sm font-medium">Zurückgestellt ({gruppen.zurueckgestellt.length})</summary>
        <div className="mt-4">
          <IdeenListe
            ideen={gruppen.zurueckgestellt}
            leer="Nichts zurückgestellt."
            onSpeichern={onSpeichern}
            onFestlegen={onFestlegen}
            speichertId={speichertId}
            gesperrt={schlaegtVor}
          />
        </div>
      </details>
    </section>
  )
}

function IdeenGruppe({
  titel,
  leer,
  ideen,
  kennzeichen,
  onSpeichern,
  onFestlegen,
  speichertId,
  gesperrt,
}: {
  titel: string
  leer: string
  ideen: Idee[]
  kennzeichen?: (idee: Idee) => string
  onSpeichern: (id: string, aenderung: IdeeAenderung) => void
  /** Ziel direkt als Pfad festlegen. Fehlt, wenn keine weiteren Pfade möglich sind. */
  onFestlegen?: (idee: Idee, aenderung: IdeeAenderung) => void
  speichertId: string | null
  gesperrt: boolean
}) {
  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold">{titel}</h3>
      <IdeenListe
        ideen={ideen}
        leer={leer}
        kennzeichen={kennzeichen}
        onSpeichern={onSpeichern}
        onFestlegen={onFestlegen}
        speichertId={speichertId}
        gesperrt={gesperrt}
      />
    </div>
  )
}

function IdeenListe({
  ideen,
  leer,
  kennzeichen,
  onSpeichern,
  onFestlegen,
  speichertId,
  gesperrt,
}: {
  ideen: Idee[]
  leer: string
  kennzeichen?: (idee: Idee) => string
  onSpeichern: (id: string, aenderung: IdeeAenderung) => void
  /** Ziel direkt als Pfad festlegen. Fehlt, wenn keine weiteren Pfade möglich sind. */
  onFestlegen?: (idee: Idee, aenderung: IdeeAenderung) => void
  speichertId: string | null
  gesperrt: boolean
}) {
  if (ideen.length === 0) return <p className="text-sm text-gray-600">{leer}</p>
  return (
    <div className="space-y-3">
      {ideen.map((idee) => (
        <IdeenKarte
          key={`${idee.id}-${idee.aktualisiert_am}`}
          idee={idee}
          kennzeichen={kennzeichen?.(idee)}
          onSpeichern={(aenderung) => onSpeichern(idee.id, aenderung)}
          onFestlegen={onFestlegen ? (aenderung) => onFestlegen(idee, aenderung) : undefined}
          speichert={speichertId === idee.id}
          gesperrt={gesperrt}
        />
      ))}
    </div>
  )
}
