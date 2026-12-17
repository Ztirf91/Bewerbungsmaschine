import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { ladeDuStaende, ladeIdeen, speicherHinweis } from '../coach/daten'
import { gruppiereIdeen } from '../coach/ideen'
import { feld, knopfLeise } from '../coach/klassen'
import { LadeFehler, Ladehinweis } from '../components/Ladehinweis'
import type { Idee } from '../types'

/** So viele Pfade trägt die Suche. Es zählen die zuletzt im Coach angehakten. */
const PFAD_LIMIT = 3

export function StellensuchePage() {
  const { session } = useAuth()
  const userId = session?.user.id

  const [laedt, setLaedt] = useState(true)
  const [ladeFehler, setLadeFehler] = useState<string | null>(null)
  const [pfade, setPfade] = useState<Idee[]>([])
  const [weiterePfade, setWeiterePfade] = useState(0)
  const [orte, setOrte] = useState<string[]>([])
  const [ortEingabe, setOrtEingabe] = useState('')

  useEffect(() => {
    if (!userId) return
    let abgebrochen = false
    Promise.all([ladeIdeen(userId), ladeDuStaende(userId)]).then(([ideenErgebnis, du]) => {
      if (abgebrochen) return
      const fehler = ideenErgebnis.error ?? du.error
      if (fehler) {
        setLadeFehler(
          speicherHinweis(
            fehler,
            'Die Pfade konnten nicht geladen werden. Vermutlich ist die Internetverbindung unterbrochen. Im Karrierecoach ist nichts verloren.',
          ),
        )
      } else {
        const erforschen = gruppiereIdeen(ideenErgebnis.ideen).erforschen
        setPfade(erforschen.slice(0, PFAD_LIMIT))
        setWeiterePfade(Math.max(0, erforschen.length - PFAD_LIMIT))
        const start = du.staende[0]?.eingabe.ort.trim()
        setOrte(start ? [start] : [])
      }
      setLaedt(false)
    })
    return () => {
      abgebrochen = true
    }
  }, [userId])

  function ortHinzufuegen() {
    const ort = ortEingabe.trim()
    if (!ort) return
    setOrte((liste) => (liste.some((eintrag) => eintrag.toLowerCase() === ort.toLowerCase()) ? liste : [...liste, ort]))
    setOrtEingabe('')
  }

  if (laedt) return <Ladehinweis text="Pfade werden geladen …" />

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Stellensuche</h1>
        <p className="mt-1 text-sm text-gray-600">
          Die Pfade legst du im Karrierecoach fest. Hier suchst du dafür an bestimmten Orten. Es gelten höchstens drei
          Richtungen, und zwar die, die du zuletzt mit „Weiter erforschen“ angehakt hast.
        </p>
      </div>

      {ladeFehler && <LadeFehler titel="Die Pfade konnten nicht geladen werden." text={ladeFehler} />}

      {!ladeFehler && (
        <>
          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Karrierepfade</h2>
            {pfade.length === 0 ? (
              <div className="rounded-lg border border-dashed border-gray-300 bg-white p-6">
                <p className="font-medium">Noch kein Pfad zum Suchen.</p>
                <p className="mt-1 text-sm text-gray-600">
                  Im Karrierecoach Richtungen vorschlagen lassen und mit „Weiter erforschen“ anhaken.
                </p>
                <Link to="/coach" className="mt-3 inline-block text-sm font-medium text-petrol underline">
                  Zum Karrierecoach
                </Link>
              </div>
            ) : (
              <ul className="space-y-3">
                {pfade.map((pfad, index) => (
                  <li key={pfad.id} className="rounded-lg border border-gray-200 bg-white p-4">
                    <p className="text-xs font-medium text-gray-500">Pfad {index + 1}</p>
                    <h3 className="text-lg font-semibold">{pfad.titel}</h3>
                    {pfad.stern_satz && <p className="mt-1 text-sm text-gray-700">{pfad.stern_satz}</p>}
                  </li>
                ))}
              </ul>
            )}
            {weiterePfade > 0 && (
              <p className="text-sm text-gray-600">
                {weiterePfade === 1
                  ? 'Eine weitere angehakte Richtung bleibt außen vor.'
                  : `${weiterePfade} weitere angehakte Richtungen bleiben außen vor.`}{' '}
                Für die Suche zählen die drei zuletzt geänderten.
              </p>
            )}
            {pfade.length > 0 && (
              <Link to="/coach" className="inline-block text-sm font-medium text-petrol underline">
                Pfade im Karrierecoach ändern
              </Link>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Orte</h2>
            <p className="text-sm text-gray-600">
              Steht im Karrierecoach ein Ort, ist er hier schon eingetragen. Orte, die du ergänzt, bleiben bis zum
              Neuladen der Seite.
            </p>
            {orte.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {orte.map((ort) => (
                  <li key={ort} className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1 text-sm">
                    <span>{ort}</span>
                    <button
                      type="button"
                      onClick={() => setOrte((liste) => liste.filter((eintrag) => eintrag !== ort))}
                      className="text-gray-500 hover:text-gray-900"
                      aria-label={`${ort} entfernen`}
                    >
                      Entfernen
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                ortHinzufuegen()
              }}
            >
              <label className="min-w-[12rem] flex-1">
                <span className="sr-only">Ort</span>
                <input
                  value={ortEingabe}
                  onChange={(event) => setOrtEingabe(event.target.value)}
                  placeholder="z. B. Hamburg oder remote"
                  className={feld}
                />
              </label>
              <button type="submit" className={knopfLeise}>
                Ort hinzufügen
              </button>
            </form>
          </section>
        </>
      )}
    </div>
  )
}
