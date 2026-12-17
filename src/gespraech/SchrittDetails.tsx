import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { GespraechKurz } from '../types'
import { EIGENE_FRAGEN, TYPISCHE_FRAGEN, beispielZahl, type SchrittInhalt, type Zeitraum } from './zeitplan'

interface Props {
  inhalt: SchrittInhalt
  eintrag: GespraechKurz
  zeitraum: Zeitraum
}

/** Was die Bewerbung zu einem Schritt schon hergibt. Ohne Analyse bleibt nur der allgemeine Text. */
export function SchrittDetails({ inhalt, eintrag, zeitraum }: Props) {
  const plan = eintrag.passungsplan ?? {}
  const zuordnung = plan.zuordnung ?? []

  switch (inhalt) {
    case 'anforderungen':
      return zuordnung.length > 0 ? (
        <Kasten titel="Kernanforderungen laut Analyse">
          <ul className="list-disc space-y-1 pl-5">
            {zuordnung.map((zeile, index) => (
              <li key={index}>{zeile.anforderung}</li>
            ))}
          </ul>
        </Kasten>
      ) : null

    case 'firma': {
      const ansprechperson = textFeld(eintrag.eckdaten, 'ansprechperson')
      const anker = plan.motivation_anker ?? []
      if (!ansprechperson && anker.length === 0) return null
      return (
        <Kasten titel="Was du schon hast">
          {ansprechperson && <p>Ansprechperson laut Anzeige: {ansprechperson}</p>}
          {anker.length > 0 && (
            <>
              <p className={ansprechperson ? 'mt-2' : ''}>Gründe für diese Stelle aus der Analyse:</p>
              <ul className="list-disc space-y-1 pl-5">
                {anker.map((punkt, index) => (
                  <li key={index}>{punkt}</li>
                ))}
              </ul>
            </>
          )}
        </Kasten>
      )
    }

    case 'unterlagen':
      return (
        <p>
          <Link to={`/bewerbung/${eintrag.id}`} className="text-petrol underline">
            Bewerbung mit Anschreiben und Lebenslauf öffnen
          </Link>
        </p>
      )

    case 'beispiele': {
      const extra = plan.unterschaetzte_belege ?? []
      if (zuordnung.length === 0 && extra.length === 0) return null
      const zahl = beispielZahl(zeitraum)
      return (
        <Kasten titel={zahl ? `Ausgangspunkte, nimm die ${zahl} stärksten` : 'Ausgangspunkte aus deinem Lebenslauf'}>
          <ul className="space-y-2">
            {zuordnung.map((zeile, index) => (
              <li key={index}>
                <p className="font-medium">{zeile.anforderung}</p>
                <p className="text-gray-700">{zeile.beleg}</p>
              </li>
            ))}
          </ul>
          {extra.length > 0 && (
            <>
              <p className="mt-3 font-medium">Das wird leicht übersehen</p>
              <ul className="list-disc space-y-1 pl-5">
                {extra.map((punkt, index) => (
                  <li key={index}>{punkt}</li>
                ))}
              </ul>
            </>
          )}
        </Kasten>
      )
    }

    case 'vorstellung':
      if (!plan.kernbotschaft && !plan.roter_faden) return null
      return (
        <Kasten titel="Dein roter Faden">
          {plan.kernbotschaft && <p>{plan.kernbotschaft}</p>}
          {plan.roter_faden && plan.roter_faden !== plan.kernbotschaft && (
            <p className="mt-2 text-gray-700">{plan.roter_faden}</p>
          )}
        </Kasten>
      )

    case 'luecken': {
      const luecken = plan.luecken ?? []
      return (
        <>
          {luecken.length > 0 && (
            <Kasten titel="Damit musst du rechnen">
              <ul className="list-disc space-y-1 pl-5">
                {luecken.map((luecke, index) => (
                  <li key={index}>{luecke}</li>
                ))}
              </ul>
              {plan.umgang_mit_luecken && <p className="mt-2 text-gray-700">{plan.umgang_mit_luecken}</p>}
            </Kasten>
          )}
          <p className="text-gray-600">
            Fragen nach Schwangerschaft, Familienplanung, Religion, Partei, Gewerkschaft oder Krankheiten ohne Bezug zur
            Stelle sind unzulässig. Du darfst ruhig zurückfragen: „Inwiefern ist das für die Stelle wichtig?“
          </p>
        </>
      )
    }

    case 'typische_fragen':
      return (
        <Kasten titel="Fragen, die fast immer kommen">
          <ul className="list-disc space-y-1 pl-5">
            {TYPISCHE_FRAGEN.map((frage) => (
              <li key={frage}>{frage}</li>
            ))}
          </ul>
        </Kasten>
      )

    case 'eigene_fragen':
      return (
        <Kasten titel="Zum Anpassen">
          <ul className="list-disc space-y-1 pl-5">
            {EIGENE_FRAGEN.map((frage) => (
              <li key={frage}>{frage}</li>
            ))}
          </ul>
        </Kasten>
      )

    case 'danach':
      return (
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <Link to={`/bewerbung/${eintrag.id}`} className="text-petrol underline">
            Notizen in der Bewerbung
          </Link>
          <Link to="/coach" className="text-petrol underline">
            Im Karrierecoach als Rückmeldung
          </Link>
        </p>
      )
  }
}

function textFeld(daten: Record<string, unknown> | null, feld: string): string {
  const wert = daten?.[feld]
  return typeof wert === 'string' ? wert.trim() : ''
}

function Kasten({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <div className="rounded-md border border-gray-100 bg-gray-50 p-3">
      <p className="mb-1 font-medium">{titel}</p>
      {children}
    </div>
  )
}
