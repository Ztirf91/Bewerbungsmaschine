import { useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { baueBrief, dateiname } from '../../lib/brief'
import { ladeProfil } from '../../lib/supabase'
import type { Bewerbung } from '../../types'

/** Word- und PDF-Download des Anschreibens (Layout aus CLAUDE.md Abschnitt 8). */
export function DownloadKasten({ bewerbung }: { bewerbung: Bewerbung }) {
  const { session } = useAuth()
  const [erzeugt, setErzeugt] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)

  async function alsWord() {
    if (!session) return
    setErzeugt(true)
    setFehler(null)
    try {
      const { profil } = await ladeProfil(session.user.id)
      // Erst beim Klick laden – die Word-Bibliothek ist groß.
      const { erzeugeWord, speichereDatei } = await import('../../lib/word')
      const blob = await erzeugeWord(baueBrief(bewerbung, profil))
      speichereDatei(blob, dateiname(bewerbung.firma, bewerbung.stelle, 'docx'))
    } catch {
      setFehler('Die Word-Datei konnte nicht erstellt werden. Vermutlich ist die Verbindung kurz weg gewesen – bitte noch einmal versuchen.')
    } finally {
      setErzeugt(false)
    }
  }

  function alsPdf() {
    // Eigener Tab mit Druckansicht; dort öffnet sich der Druckdialog („Als PDF speichern“).
    window.open(`/bewerbung/${bewerbung.id}/druck`, '_blank', 'noopener')
  }

  return (
    <section id="download" className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
      <h2 className="text-lg font-semibold">Herunterladen</h2>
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
          Als PDF
        </button>
      </div>
      <p className="text-xs text-gray-500">
        Verwendet wird der gespeicherte Stand des Anschreibens. Absender und Fußzeile kommen aus deinem Profil.
      </p>
      {fehler && <p className="text-sm text-red-700">{fehler}</p>}
    </section>
  )
}
