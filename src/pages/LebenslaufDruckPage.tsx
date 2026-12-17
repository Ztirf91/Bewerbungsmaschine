import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { LebenslaufBlatt } from '../components/LebenslaufBlatt'
import { dateiname } from '../lib/brief'
import { alsLebenslauf, lebenslaufKontakt } from '../lib/lebenslauf'
import { ladeProfil } from '../lib/supabase'
import type { LebenslaufDokument } from '../types'

/** Druckansicht des Lebenslaufs. Im Druckfenster „Als PDF speichern“ wählen. */
export function LebenslaufDruckPage() {
  const { session } = useAuth()
  const userId = session?.user.id
  const [name, setName] = useState('')
  const [kontakt, setKontakt] = useState('')
  const [dokument, setDokument] = useState<LebenslaufDokument | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return
    ladeProfil(userId).then(({ profil, error }) => {
      if (error || !profil) {
        setFehler('Der Lebenslauf konnte nicht geladen werden.')
        return
      }
      const fassung = alsLebenslauf(profil.lebenslauf_json)
      if (!fassung) {
        setFehler('Es gibt noch keine gesetzte Fassung. Erstelle sie zuerst auf der Seite Lebenslauf.')
        return
      }
      setName(profil.vollname?.trim() ?? '')
      setKontakt(lebenslaufKontakt(profil))
      setDokument(fassung)
      document.title = dateiname('lebenslauf', profil.vollname?.trim() || 'Lebenslauf', 'pdf').replace(/\.pdf$/, '')
    })
  }, [userId])

  useEffect(() => {
    if (!dokument) return
    const timer = setTimeout(() => window.print(), 400)
    return () => clearTimeout(timer)
  }, [dokument])

  if (fehler) return <p className="p-8">{fehler}</p>
  if (!dokument) return <p className="p-8 text-gray-600">Lebenslauf wird vorbereitet …</p>

  return (
    <div className="brief-umgebung">
      <div className="nicht-drucken mx-auto flex max-w-[210mm] items-center justify-between gap-4 py-4 text-sm">
        <span className="text-gray-600">
          Im Druckfenster bei „Ziel“ <strong>„Als PDF speichern“</strong> wählen. Kopf- und Fußzeilen des Browsers ausschalten.
        </span>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-md bg-petrol px-4 py-2 font-medium text-white hover:bg-petrol-dunkel"
        >
          Drucken / als PDF speichern
        </button>
      </div>
      <LebenslaufBlatt name={name} kontakt={kontakt} dokument={dokument} />
    </div>
  )
}
