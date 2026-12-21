import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/AuthContext'
import { baueBrief, dateiname } from '../../lib/brief'
import { ladeProfil, ladeUnterschrift } from '../../lib/supabase'
import { leseUnterschrift } from '../../lib/unterschrift'
import type { Bewerbung } from '../../types'

/**
 * Alle Unterlagen der Bewerbung an einer Stelle: Anschreiben als Word und PDF, dazu der Lebenslauf.
 * onZumLebenslauf: öffnet „Lebenslauf zur Stelle“ im Schritt „Schreiben“.
 */
export function DownloadKasten({ bewerbung, onZumLebenslauf }: { bewerbung: Bewerbung; onZumLebenslauf?: () => void }) {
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
  const angepasst = Boolean(bewerbung.lebenslauf_json)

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

  // Eigener Tab mit Druckansicht; dort öffnet sich der Druckdialog („Als PDF speichern“).
  // Ein echter Link statt window.open: Den blockiert kein Pop-up-Schutz, und er lässt sich auch per Rechtsklick öffnen.
  const pdfAdresse = `/bewerbung/${bewerbung.id}/druck${unterschreiben ? '' : '?unterschrift=0'}`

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

      <h3 className="text-sm font-semibold">Anschreiben</h3>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={alsWord}
          disabled={erzeugt || hatUnterschrift === null}
          className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
        >
          {erzeugt ? 'Wird erstellt …' : 'Als Word (.docx)'}
        </button>
        <a
          href={hatUnterschrift === null ? undefined : pdfAdresse}
          aria-disabled={hatUnterschrift === null}
          target="_blank"
          rel="noopener"
          className="rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell"
        >
          Anschreiben als PDF ↗
        </a>
      </div>
      <p className="text-xs text-gray-500">
        Das PDF entsteht über den Druckdialog: Es öffnet sich ein neuer Tab, dort bei „Ziel“ „Als PDF speichern“ wählen. Verwendet wird der gespeicherte Stand des Anschreibens. Absender und Fußzeile kommen aus deinem Lebenslauf.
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
      {fehler && <p role="alert" className="text-sm text-red-700">{fehler}</p>}

      <h3 className="pt-2 text-sm font-semibold">Lebenslauf</h3>
      <div className="flex flex-wrap items-center gap-2">
        {/* Gibt es eine Fassung für diese Stelle, führt der Link dorthin, sonst zum allgemeinen Lebenslauf. */}
        <a
          href={angepasst ? `/bewerbung/${bewerbung.id}/lebenslauf` : '/lebenslauf/druck'}
          target="_blank"
          rel="noopener"
          className="rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell"
        >
          {angepasst ? 'Lebenslauf zur Stelle als PDF ↗' : 'Lebenslauf als PDF ↗'}
        </a>
        {onZumLebenslauf && (
          <button type="button" onClick={onZumLebenslauf} className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50">
            {angepasst ? 'Ansehen und ändern' : 'An diese Stelle anpassen'}
          </button>
        )}
      </div>
      <p className="text-xs text-gray-500">
        {angepasst
          ? 'Mit dem Profiltext, den du für diese Stelle gespeichert hast. Farbe und Schrift sind dieselben wie im Anschreiben.'
          : 'Das ist noch dein allgemeiner Lebenslauf. Den Profiltext kannst du an diese Stelle anpassen. Farbe und Schrift sind dieselben wie im Anschreiben.'}
      </p>
    </section>
  )
}
