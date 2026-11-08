import type { ReactNode } from 'react'
import type { Passungsplan } from '../../types'

const passungFarbe: Record<string, string> = {
  hoch: 'bg-green-100 text-green-800',
  mittel: 'bg-amber-100 text-amber-900',
  gering: 'bg-red-100 text-red-800',
}

/** Was die KI über die Passung herausgefunden hat. Nur lesen – Grundlage zum Prüfen des Anschreibens. */
export function AnalyseKasten({ plan }: { plan: Passungsplan | null }) {
  if (!plan) {
    return (
      <section className="rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-500">
        Zu dieser Bewerbung gibt es keine Analyse.
      </section>
    )
  }

  return (
    <section id="analyse" className="space-y-4 rounded-lg border border-gray-200 bg-white p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Analyse</h2>
        {plan.passung && (
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${passungFarbe[plan.passung] ?? 'bg-gray-100'}`}>
            Passung {plan.passung}
          </span>
        )}
      </div>

      {plan.kernbotschaft && (
        <Abschnitt titel="Kernbotschaft">
          <p>{plan.kernbotschaft}</p>
        </Abschnitt>
      )}

      {plan.roter_faden && (
        <Abschnitt titel="Roter Faden">
          <p>{plan.roter_faden}</p>
        </Abschnitt>
      )}

      {plan.zuordnung && plan.zuordnung.length > 0 && (
        <Abschnitt titel="Anforderung → Beleg">
          <ul className="space-y-2">
            {plan.zuordnung.map((z, i) => (
              <li key={i}>
                <span className="font-medium">{z.anforderung}</span>
                <span className="block text-gray-600">
                  {z.beleg} <span className="text-xs text-gray-400">({z.staerke})</span>
                </span>
              </li>
            ))}
          </ul>
        </Abschnitt>
      )}

      {plan.luecken && plan.luecken.length > 0 && (
        <Abschnitt titel="Lücken laut Analyse">
          <ul className="list-disc pl-5">
            {plan.luecken.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
          {plan.umgang_mit_luecken && <p className="mt-1 text-gray-600">Umgang: {plan.umgang_mit_luecken}</p>}
        </Abschnitt>
      )}
    </section>
  )
}

function Abschnitt({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold tracking-wide text-gray-500 uppercase">{titel}</h3>
      {children}
    </div>
  )
}
