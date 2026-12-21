import '../components/bewerbung/dokumente.css'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { LebenslaufBlatt } from '../components/LebenslaufBlatt'
import { dateiname } from '../lib/brief'
import { alsLebenslauf, lebenslaufKontakt } from '../lib/lebenslauf'
import { useProfilfoto } from '../lib/useProfilfoto'
import { ladeProfil, supabase } from '../lib/supabase'
import type { LebenslaufDokument } from '../types'

/** Druckansicht des Lebenslaufs. Im Druckfenster „Als PDF speichern“ wählen. */
export function LebenslaufDruckPage() {
  const { session } = useAuth()
  const userId = session?.user.id
  // Mit ?pfad=<id> steht oben der Profiltext, den die Person für diesen Pfad geschrieben hat.
  const pfadId = useSearchParams()[0].get('pfad')
  const [name, setName] = useState('')
  const [kontakt, setKontakt] = useState('')
  const [dokument, setDokument] = useState<LebenslaufDokument | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const foto = useProfilfoto(userId)

  useEffect(() => {
    if (!userId) return
    const pfadAbfrage = pfadId
      ? supabase.from('coach_ideen').select('titel, profiltext').eq('id', pfadId).maybeSingle()
      : Promise.resolve({ data: null })
    Promise.all([ladeProfil(userId), pfadAbfrage]).then(([{ profil, error }, { data: pfad }]) => {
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
      const profiltext = typeof pfad?.profiltext === 'string' ? pfad.profiltext.trim() : ''
      setDokument(profiltext ? { ...fassung, kurzprofil: profiltext } : fassung)
      document.title = dateiname('lebenslauf', profil.vollname?.trim() || 'Lebenslauf', 'pdf').replace(/\.pdf$/, '')
    })
  }, [userId, pfadId])

  useEffect(() => {
    if (!dokument || !foto.geladen) return
    const timer = setTimeout(() => window.print(), 400)
    return () => clearTimeout(timer)
  }, [dokument, foto.geladen])

  if (fehler) return <p role="alert" className="p-8 text-red-100">{fehler}</p>
  if (!dokument) return <p role="status" className="p-8 text-white">Lebenslauf wird vorbereitet …</p>

  return (
    <main className="brief-umgebung">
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
      <LebenslaufBlatt name={name} kontakt={kontakt} dokument={dokument} fotoUrl={foto.url} />
    </main>
  )
}
