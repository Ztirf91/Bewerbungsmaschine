import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import { formatiereDatumZeit } from '../lib/datum'
import { ladeKiNutzung, ladeKiNutzungSummen, type KiNutzungSumme } from '../lib/supabase'
import type { KiNutzung } from '../types'

const PFAD_NAME: Record<string, string> = {
  'bewerbung/erstellen': 'Neue Bewerbung',
  'bewerbung/neu-schreiben': 'Anschreiben neu',
  'lebenslauf/erstellen': 'Lebenslauf setzen',
  'lebenslauf/anpassen': 'Lebenslauf anpassen',
  'coach/sitzung': 'Coach-Sitzung',
  'coach/bild': 'Coach-Bild',
  'coach/welt-karte': 'Weltkarte',
  'coach/pfad': 'Pfad',
  'coach/pfad-pruefung': 'Pfad-Prüfung',
  'coach/konflikte': 'Wünsche abwägen',
  'coach/gespraech': 'Coach-Gespräch',
  'coach/strategie': 'Strategie',
  'stellen/begriffe': 'Stellen-Begriffe',
  'stellen/einordnen': 'Stellen einordnen',
  'gespraech/fragen': 'Gesprächsfragen',
  'gespraech/rueckmeldung': 'Gesprächsrückmeldung',
  'gespraech/geschichte': 'Beispielgeschichte',
}

interface Summe {
  aufrufe: number
  tokensEin: number
  tokensAus: number
  kosten: number
}

interface NutzerSumme extends Summe {
  userId: string
  email: string
}

function leer(): Summe {
  return { aufrufe: 0, tokensEin: 0, tokensAus: 0, kosten: 0 }
}

function addiere(summe: Summe, zeile: KiNutzung) {
  summe.aufrufe += 1
  summe.tokensEin += zeile.tokens_ein
  summe.tokensAus += zeile.tokens_aus
  summe.kosten += Number(zeile.kosten_usd) || 0
}

function zahl(wert: number) {
  return wert.toLocaleString('de-DE')
}

function geld(usd: number) {
  return usd.toLocaleString('de-DE', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 4 })
}

function pfadName(pfad: string) {
  return PFAD_NAME[pfad] ?? pfad
}

function tabelleFehlt(error: { code?: string; message?: string } | null) {
  if (!error) return false
  const text = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase()
  return text.includes('ki_nutzung') || error.code === 'PGRST205' || error.code === '42P01'
}

function SummenKarten({ summe, titel }: { summe: Summe; titel: string }) {
  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">{titel}</h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-petrol/10 bg-white px-3 py-2">
          <dt className="text-xs text-gray-500">Aufrufe</dt>
          <dd className="text-lg font-semibold">{zahl(summe.aufrufe)}</dd>
        </div>
        <div className="rounded-lg border border-petrol/10 bg-white px-3 py-2">
          <dt className="text-xs text-gray-500">Tokens Eingabe</dt>
          <dd className="text-lg font-semibold">{zahl(summe.tokensEin)}</dd>
        </div>
        <div className="rounded-lg border border-petrol/10 bg-white px-3 py-2">
          <dt className="text-xs text-gray-500">Tokens Ausgabe</dt>
          <dd className="text-lg font-semibold">{zahl(summe.tokensAus)}</dd>
        </div>
        <div className="rounded-lg border border-petrol/10 bg-white px-3 py-2">
          <dt className="text-xs text-gray-500">Kosten (geschätzt)</dt>
          <dd className="text-lg font-semibold">{geld(summe.kosten)}</dd>
        </div>
      </dl>
    </div>
  )
}

/**
 * Übersicht der KI-Aufrufe. Jede Person sieht die eigenen Zahlen.
 * Wer in app_admins steht, sieht zusätzlich die Summen aller Nutzer.
 */
export function NutzungPage() {
  const { istAdmin } = useAuth()
  const [eintraege, setEintraege] = useState<KiNutzung[]>([])
  /** Summen aus der Datenbank. null, solange die Funktion dafür fehlt: Dann wird aus den Zeilen gerechnet. */
  const [summen, setSummen] = useState<KiNutzungSumme[] | null>(null)
  const [laedt, setLaedt] = useState(true)
  const [ladeFehler, setLadeFehler] = useState<string | null>(null)

  useEffect(() => {
    let abgebrochen = false
    ladeKiNutzungSummen().then(async (gerechnet) => {
      // Mit den Summen aus der Datenbank reichen die letzten 50 Zeilen für die Liste.
      // Ohne sie (Funktion fehlt noch) laden wir viele Zeilen und rechnen hier.
      const { eintraege: geladen, error } = await ladeKiNutzung(gerechnet.error ? 5000 : 50)
      if (abgebrochen) return
      if (!gerechnet.error) setSummen(gerechnet.summen)
      if (error) {
        setLadeFehler(
          tabelleFehlt(error)
            ? 'Die Nutzungstabelle fehlt noch. Bitte die Datei supabase/migrations/20261220_ki_nutzung.sql im Supabase-SQL-Editor ausführen und die Seite neu laden.'
            : 'Die Nutzung konnte nicht geladen werden. Bitte die Seite neu laden.',
        )
      } else {
        setEintraege(geladen)
      }
      setLaedt(false)
    })
    return () => {
      abgebrochen = true
    }
  }, [])


  const jeNutzer = useMemo(() => {
    if (summen) {
      return summen
        .map((zeile) => ({
          userId: zeile.user_id,
          email: zeile.email || 'ohne E-Mail',
          aufrufe: zeile.aufrufe,
          tokensEin: zeile.tokens_ein,
          tokensAus: zeile.tokens_aus,
          kosten: zeile.kosten_usd,
        }))
        .sort((a, b) => b.kosten - a.kosten)
    }
    const map = new Map<string, NutzerSumme>()
    for (const zeile of eintraege) {
      const vorhanden = map.get(zeile.user_id)
      if (vorhanden) {
        addiere(vorhanden, zeile)
        if (!vorhanden.email && zeile.email) vorhanden.email = zeile.email
      } else {
        const neu: NutzerSumme = { userId: zeile.user_id, email: zeile.email || 'ohne E-Mail', ...leer() }
        addiere(neu, zeile)
        map.set(zeile.user_id, neu)
      }
    }
    return [...map.values()].sort((a, b) => b.kosten - a.kosten)
  }, [eintraege, summen])

  const gesamt = useMemo(() => {
    const summe = leer()
    for (const nutzer of jeNutzer) {
      summe.aufrufe += nutzer.aufrufe
      summe.tokensEin += nutzer.tokensEin
      summe.tokensAus += nutzer.tokensAus
      summe.kosten += nutzer.kosten
    }
    return summe
  }, [jeNutzer])

  if (laedt) return <Ladehinweis text="Nutzung wird geladen …" />
  if (ladeFehler) return <LadeFehler titel="Die Nutzung konnte nicht geladen werden." text={ladeFehler} />

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Nutzung</h1>
        <p className="mt-1 text-sm text-gray-600">
          Tokens und geschätzte Kosten der KI-Aufrufe. Die Beträge folgen den Listenpreisen der Modelle, nicht der
          Rechnung von OpenAI.
        </p>
      </div>

      {istAdmin ? (
        <>
          <SummenKarten summe={gesamt} titel="Alle Nutzer zusammen" />
          <div>
            <h2 className="mb-3 text-lg font-semibold">Je Nutzer</h2>
            {jeNutzer.length === 0 ? (
              <p className="text-gray-600">Noch keine KI-Aufrufe erfasst.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[32rem] text-left text-sm">
                  <thead>
                    <tr className="border-b border-petrol/15 text-gray-500">
                      <th className="py-2 pr-3 font-medium">Person</th>
                      <th className="py-2 pr-3 font-medium">Aufrufe</th>
                      <th className="py-2 pr-3 font-medium">Tokens</th>
                      <th className="py-2 font-medium">Kosten</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jeNutzer.map((nutzer) => (
                      <tr key={nutzer.userId} className="border-b border-petrol/10">
                        <td className="py-2 pr-3">{nutzer.email}</td>
                        <td className="py-2 pr-3">{zahl(nutzer.aufrufe)}</td>
                        <td className="py-2 pr-3">{zahl(nutzer.tokensEin + nutzer.tokensAus)}</td>
                        <td className="py-2">{geld(nutzer.kosten)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <SummenKarten summe={gesamt} titel="Deine Nutzung" />
      )}

      <div>
        <h2 className="mb-3 text-lg font-semibold">{istAdmin ? 'Letzte Aufrufe' : 'Deine letzten Aufrufe'}</h2>
        {eintraege.length === 0 ? (
          <p className="text-gray-600">Noch keine KI-Aufrufe erfasst.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead>
                <tr className="border-b border-petrol/15 text-gray-500">
                  <th className="py-2 pr-3 font-medium">Wann</th>
                  {istAdmin && <th className="py-2 pr-3 font-medium">Person</th>}
                  <th className="py-2 pr-3 font-medium">Was</th>
                  <th className="py-2 pr-3 font-medium">Modell</th>
                  <th className="py-2 pr-3 font-medium">Tokens</th>
                  <th className="py-2 font-medium">Kosten</th>
                </tr>
              </thead>
              <tbody>
                {eintraege.slice(0, 50).map((zeile) => (
                  <tr key={zeile.id} className="border-b border-petrol/10">
                    <td className="py-2 pr-3 whitespace-nowrap">{formatiereDatumZeit(zeile.erstellt_am)}</td>
                    {istAdmin && <td className="py-2 pr-3">{zeile.email || 'ohne E-Mail'}</td>}
                    <td className="py-2 pr-3">{pfadName(zeile.pfad)}</td>
                    <td className="py-2 pr-3">{zeile.modell}</td>
                    <td className="py-2 pr-3">{zahl(zeile.tokens_ein + zeile.tokens_aus)}</td>
                    <td className="py-2">{geld(Number(zeile.kosten_usd) || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
