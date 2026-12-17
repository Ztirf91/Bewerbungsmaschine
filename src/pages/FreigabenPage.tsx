import { useEffect, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Ladehinweis } from '../components/Ladehinweis'
import { formatiereDatumZeit } from '../lib/datum'
import { ladeZugangListe, setzeZugangStatus, type Zugang } from '../lib/zugang'

const STATUS_TEXT = {
  angefragt: 'Wartet',
  freigegeben: 'Freigegeben',
  gesperrt: 'Gesperrt',
} as const

/** Nur für dich: neue Leute freigeben oder sperren, bevor sie Tokens verbrauchen. */
export function FreigabenPage() {
  const { istAdmin, zugangLaedt, zugangFehler } = useAuth()
  const [liste, setListe] = useState<Zugang[]>([])
  const [fehler, setFehler] = useState<string | null>(null)
  const [laedt, setLaedt] = useState(true)
  const [arbeitet, setArbeitet] = useState<string | null>(null)

  async function laden() {
    setLaedt(true)
    setFehler(null)
    const { liste: daten, error } = await ladeZugangListe()
    setLaedt(false)
    if (error) {
      setFehler(error.message)
      return
    }
    setListe(daten)
  }

  useEffect(() => {
    if (!istAdmin) return
    void laden()
    // Nur beim Öffnen der Seite laden; Freigeben/Sperren ruft laden() selbst auf.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [istAdmin])

  if (zugangLaedt) return <Ladehinweis text="Rechte werden geprüft …" />
  if (!istAdmin) return <Navigate to="/" replace />

  async function aendern(userId: string, status: 'freigegeben' | 'gesperrt') {
    setArbeitet(userId)
    const { error } = await setzeZugangStatus(userId, status)
    setArbeitet(null)
    if (error) {
      setFehler(error.message)
      return
    }
    await laden()
  }

  const wartend = liste.filter((z) => z.status === 'angefragt')
  const andere = liste.filter((z) => z.status !== 'angefragt')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-titel text-2xl font-bold text-petrol-dunkel">Freigaben</h1>
        <p className="mt-1 text-sm text-gray-600">
          Neue Leute melden sich mit ihrer E-Mail an und warten hier. Erst nach Freigabe können sie Bewerbungen und den
          Coach nutzen – die KI-Aufrufe gehen auf dein Konto.
        </p>
      </div>

      {(fehler || zugangFehler) && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-900">
          {fehler ?? zugangFehler}
        </p>
      )}

      {laedt ? (
        <Ladehinweis text="Liste wird geladen …" />
      ) : (
        <>
          <Abschnitt titel={`Wartend (${wartend.length})`}>
            {wartend.length === 0 ? (
              <p className="text-sm text-gray-600">Niemand wartet gerade.</p>
            ) : (
              <ul className="space-y-3">
                {wartend.map((eintrag) => (
                  <Zeile
                    key={eintrag.user_id}
                    eintrag={eintrag}
                    arbeitet={arbeitet === eintrag.user_id}
                    onFreigeben={() => void aendern(eintrag.user_id, 'freigegeben')}
                    onSperren={() => void aendern(eintrag.user_id, 'gesperrt')}
                  />
                ))}
              </ul>
            )}
          </Abschnitt>

          <Abschnitt titel={`Alle anderen (${andere.length})`}>
            {andere.length === 0 ? (
              <p className="text-sm text-gray-600">Noch niemanden freigegeben oder gesperrt.</p>
            ) : (
              <ul className="space-y-3">
                {andere.map((eintrag) => (
                  <Zeile
                    key={eintrag.user_id}
                    eintrag={eintrag}
                    arbeitet={arbeitet === eintrag.user_id}
                    onFreigeben={() => void aendern(eintrag.user_id, 'freigegeben')}
                    onSperren={() => void aendern(eintrag.user_id, 'gesperrt')}
                  />
                ))}
              </ul>
            )}
          </Abschnitt>
        </>
      )}
    </div>
  )
}

function Abschnitt({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
      <h2 className="text-lg font-semibold">{titel}</h2>
      {children}
    </section>
  )
}

function Zeile({
  eintrag,
  arbeitet,
  onFreigeben,
  onSperren,
}: {
  eintrag: Zugang
  arbeitet: boolean
  onFreigeben: () => void
  onSperren: () => void
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-gray-100 bg-papier/40 px-3 py-2 text-sm">
      <div>
        <p className="font-medium">{eintrag.email}</p>
        <p className="text-xs text-gray-600">
          {STATUS_TEXT[eintrag.status]} · angefragt {formatiereDatumZeit(eintrag.angefragt_am)}
          {eintrag.entschieden_am ? ` · entschieden ${formatiereDatumZeit(eintrag.entschieden_am)}` : ''}
        </p>
      </div>
      <div className="flex gap-2">
        {eintrag.status !== 'freigegeben' && (
          <button
            type="button"
            onClick={onFreigeben}
            disabled={arbeitet}
            className="rounded bg-petrol px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
          >
            Freigeben
          </button>
        )}
        {eintrag.status !== 'gesperrt' && (
          <button
            type="button"
            onClick={onSperren}
            disabled={arbeitet}
            className="rounded border border-gray-300 px-3 py-1 text-xs disabled:opacity-50"
          >
            Sperren
          </button>
        )}
      </div>
    </li>
  )
}
