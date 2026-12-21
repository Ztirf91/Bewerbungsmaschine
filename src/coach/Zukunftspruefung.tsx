import { useState } from 'react'
import { fragZukunft } from './aufruf'
import { speichereZukunft } from './daten'
import { knopfLeise } from './klassen'
import type { Idee, Zukunft, ZukunftLage } from '../types'

const LAGE: Record<ZukunftLage, { name: string; klassen: string; balken: string }> = {
  ki_uebernimmt: { name: 'übernimmt KI wohl', klassen: 'bg-amber-100 text-amber-950', balken: 'bg-amber-400' },
  ki_hilft: { name: 'KI hilft dabei', klassen: 'bg-petrol-hell text-petrol-dunkel', balken: 'bg-petrol-mittel' },
  bleibt: { name: 'bleibt beim Menschen', klassen: 'bg-green-100 text-green-900', balken: 'bg-green-600' },
}

interface Props {
  idee: Idee
  /** Bestätigte Stärken aus dem Bild von dir und die Erfahrung aus dem Coach: Daraus liest die KI den eigenen Vorteil. */
  staerken: string[]
  erfahrung: string
  gesperrt: boolean
}

/**
 * Zukunftsprüfung für einen Pfad: die Arbeit in Aufgaben zerlegt, je Aufgabe eingeordnet, was KI damit macht,
 * dazu das große Bild, der eigene Vorteil und offene Fragen. Nur zur Information: Nichts wird danach sortiert.
 * Die Einschätzung ist eine begründete Sicht, keine Vorhersage. Das steht auch auf der Karte.
 */
export function Zukunftspruefung({ idee, staerken, erfahrung, gesperrt }: Props) {
  const [zukunft, setZukunft] = useState<Zukunft | null>(idee.zukunft ?? null)
  const [laeuft, setLaeuft] = useState(false)
  const [hinweis, setHinweis] = useState<string | null>(null)

  async function pruefen() {
    setLaeuft(true)
    setHinweis(null)
    const ergebnis = await fragZukunft({
      idee: { titel: idee.titel, a_satz: idee.a_satz, stern_satz: idee.stern_satz, welt_satz: idee.welt_satz },
      staerken,
      erfahrung,
    })
    setLaeuft(false)
    if (ergebnis.art !== 'ok') {
      setHinweis(
        ergebnis.art === 'eingabe'
          ? ergebnis.meldung
          : ergebnis.art === 'fehler'
            ? `${ergebnis.titel} ${ergebnis.ursache}`
            : 'Bitte neu anmelden und noch einmal versuchen.',
      )
      return
    }
    const neu: Zukunft = { ...ergebnis.daten, erstellt_am: new Date().toISOString() }
    setZukunft(neu)
    const { error } = await speichereZukunft(idee.id, neu)
    if (error) {
      setHinweis(
        'Die Prüfung steht hier, konnte aber nicht gespeichert werden. Vermutlich fehlt in der Datenbank noch die Spalte dafür (Datei supabase/migrations/20261221_zukunft.sql im SQL-Editor ausführen).',
      )
    }
  }

  const anteil = (lage: ZukunftLage) => (zukunft ? zukunft.aufgaben.filter((aufgabe) => aufgabe.lage === lage).length : 0)

  return (
    <details className="rounded-lg border border-gray-200 p-3 text-sm" open={Boolean(zukunft) || undefined}>
      <summary className="font-semibold">Zukunftsprüfung: Was macht KI mit dieser Arbeit?</summary>

      {!zukunft ? (
        <div className="mt-2 space-y-2">
          <p className="text-gray-700">
            Die KI zerlegt diese Arbeit in ihre typischen Aufgaben und ordnet ein, welche sie wohl übernimmt, wo sie hilft
            und was beim Menschen bleibt. Dazu das große Bild und wo dein Vorteil liegt.
          </p>
          <button type="button" onClick={() => void pruefen()} disabled={laeuft || gesperrt} className={knopfLeise}>
            {laeuft ? 'Wird geprüft …' : 'Zukunftsprüfung machen'}
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          {zukunft.grosses_bild && (
            <div>
              <h4 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">Das große Bild</h4>
              <p className="mt-1 leading-relaxed text-gray-800">{zukunft.grosses_bild}</p>
            </div>
          )}

          <div>
            <h4 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">Die Arbeit, in Aufgaben zerlegt</h4>
            {/* Ein Balken zeigt das Verhältnis auf einen Blick. Die Liste darunter sagt dasselbe in Worten. */}
            <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
              {(['bleibt', 'ki_hilft', 'ki_uebernimmt'] as const).map((lage) => (
                <span key={lage} className={LAGE[lage].balken} style={{ flexGrow: anteil(lage) }} />
              ))}
            </div>
            <p className="mt-1 text-xs text-gray-600">
              {anteil('bleibt')} bleiben beim Menschen, bei {anteil('ki_hilft')} hilft KI, {anteil('ki_uebernimmt')} übernimmt sie wohl.
              {zukunft.einordnung && ` ${zukunft.einordnung}`}
            </p>
            <ul className="mt-2 space-y-2">
              {zukunft.aufgaben.map((aufgabe) => (
                <li key={aufgabe.aufgabe} className="grid gap-x-3 gap-y-0.5 sm:grid-cols-[11rem_minmax(0,1fr)]">
                  <span>
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${LAGE[aufgabe.lage].klassen}`}>{LAGE[aufgabe.lage].name}</span>
                  </span>
                  <span>
                    <span className="font-medium">{aufgabe.aufgabe}</span>
                    {aufgabe.warum && <span className="block text-gray-600">{aufgabe.warum}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Liste titel="Dein Vorteil" punkte={zukunft.dein_vorteil} leer="Dazu steht in deinem Bild noch zu wenig. Sprich im Coach über deine Erfahrung." />
            <Liste titel="Dein Hebel mit KI" punkte={zukunft.hebel} />
          </div>
          <Liste titel="Offen: das solltest du Leute im Beruf fragen" punkte={zukunft.offen} />

          <p className="text-xs text-gray-500">
            Eine begründete Einschätzung, keine Vorhersage. Die KI kennt keine aktuellen Arbeitsmarktzahlen, und wie
            schnell sich Arbeit wirklich ändert, weiß niemand. Stand {new Date(zukunft.erstellt_am).toLocaleDateString('de-DE')}.{' '}
            <button type="button" onClick={() => void pruefen()} disabled={laeuft || gesperrt} className="text-petrol underline disabled:opacity-50">
              {laeuft ? 'Wird neu geprüft …' : 'Neu prüfen'}
            </button>
          </p>
        </div>
      )}

      {hinweis && (
        <p role="alert" className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-amber-950">
          {hinweis}
        </p>
      )}
    </details>
  )
}

function Liste({ titel, punkte, leer }: { titel: string; punkte: string[]; leer?: string }) {
  if (punkte.length === 0 && !leer) return null
  return (
    <div>
      <h4 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{titel}</h4>
      {punkte.length === 0 ? (
        <p className="mt-1 text-gray-600">{leer}</p>
      ) : (
        <ul className="mt-1 list-disc space-y-1 pl-5 text-gray-800">
          {punkte.map((punkt) => (
            <li key={punkt}>{punkt}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
