import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/AuthContext'
import { baueBrief, dateiname } from '../../lib/brief'
import { ladeProfil, ladeUnterschrift } from '../../lib/supabase'
import { leseUnterschrift } from '../../lib/unterschrift'
import type { Bewerbung } from '../../types'

/** Word- und PDF-Download des Anschreibens (Layout aus CLAUDE.md Abschnitt 8). */
export function DownloadKasten({ bewerbung }: { bewerbung: Bewerbung }) {
  const { session } = useAuth()
  const userId = session?.user.id
  const [erzeugt, setErzeugt] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  /** null = wird noch geprüft */
  const [hatUnterschrift, setHatUnterschrift] = useState<boolean | null>(null)
  const [mitUnterschrift, setMitUnterschrift] = useState(true)

  useEffect(() => {
    if (!userId) return
    let abgebrochen = false
    ladeUnterschrift(userId).then(({ bild }) => {
      if (!abgebrochen) setHatUnterschrift(Boolean(bild))
    })
    return () => {
      abgebrochen = true
    }
  }, [userId])

  const unterschreiben = Boolean(hatUnterschrift && mitUnterschrift)

  async function alsWord() {
    if (!userId) return
    setErzeugt(true)
    setFehler(null)
    try {
      const [{ profil }, { bild }] = await Promise.all([
        ladeProfil(userId),
        unterschreiben ? ladeUnterschrift(userId) : Promise.resolve({ bild: null }),
      ])
      // Erst beim Klick laden – die Word-Bibliothek ist groß.
      const { erzeugeWord, speichereDatei } = await import('../../lib/word')
      const unterschrift = bild ? await leseUnterschrift(bild) : null
      const blob = await erzeugeWord(baueBrief(bewerbung, profil), unterschrift)
      speichereDatei(blob, dateiname('anschreiben', bewerbung.firma, 'docx'))
    } catch {
      setFehler('Die Word-Datei konnte nicht erstellt werden. Vermutlich ist die Verbindung kurz weg gewesen – bitte noch einmal versuchen.')
    } finally {
      setErzeugt(false)
    }
  }

  function alsPdf() {
    // Eigener Tab mit Druckansicht; dort öffnet sich der Druckdialog („Als PDF speichern“).
    const zusatz = unterschreiben ? '' : '?unterschrift=0'
    window.open(`/bewerbung/${bewerbung.id}/druck${zusatz}`, '_blank', 'noopener')
  }

  return (
    <section id="download" className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
      <h2 className="text-lg font-semibold">Herunterladen</h2>

      {hatUnterschrift && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={mitUnterschrift}
            onChange={(e) => setMitUnterschrift(e.target.checked)}
            className="h-4 w-4 accent-petrol"
          />
          Mit Unterschrift
        </label>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={alsWord}
          disabled={erzeugt}
          className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
        >
          {erzeugt ? 'Wird erstellt …' : 'Als Word (.docx)'}
        </button>
        <button
          type="button"
          onClick={alsPdf}
          className="rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell"
        >
          Anschreiben als PDF
        </button>
      </div>
      <p className="text-xs text-gray-500">
        Verwendet wird der gespeicherte Stand des Anschreibens. Absender und Fußzeile kommen aus deinem Lebenslauf.
        {hatUnterschrift === false && (
          <>
            {' '}
            Eine Unterschrift kannst du im{' '}
            <Link to="/lebenslauf#unterschrift" className="text-petrol underline">
              Lebenslauf
            </Link>{' '}
            hinterlegen.
          </>
        )}
      </p>
      {fehler && <p className="text-sm text-red-700">{fehler}</p>}
    </section>
  )
}
