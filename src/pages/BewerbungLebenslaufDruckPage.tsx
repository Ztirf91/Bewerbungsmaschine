import '../components/bewerbung/dokumente.css'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { LebenslaufBlatt } from '../components/LebenslaufBlatt'
import { dateiname } from '../lib/brief'
import { alsLebenslauf, lebenslaufKontakt, mitFarbe } from '../lib/lebenslauf'
import { useProfilfoto } from '../lib/useProfilfoto'
import { ladeBewerbung, ladeProfil } from '../lib/supabase'
import type { LebenslaufDokument } from '../types'

/** Druckansicht des Lebenslaufs dieser Bewerbung. Der vorgeschlagene Dateiname enthält Firma und Datum. */
export function BewerbungLebenslaufDruckPage() {
  const { id } = useParams()
  const { session } = useAuth()
  const userId = session?.user.id
  const [name, setName] = useState('')
  const [kontakt, setKontakt] = useState('')
  const [dokument, setDokument] = useState<LebenslaufDokument | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const foto = useProfilfoto(userId)

  useEffect(() => {
    if (!id || !userId) return
    Promise.all([ladeBewerbung(id), ladeProfil(userId)]).then(([b, p]) => {
      if (!b.bewerbung) {
        setFehler('Die Bewerbung wurde nicht gefunden.')
        return
      }
      const fassung = alsLebenslauf(b.bewerbung.lebenslauf_json)
      if (!fassung) {
        setFehler('Für diese Bewerbung gibt es noch keinen angepassten Lebenslauf.')
        return
      }
      setName(p.profil?.vollname?.trim() ?? '')
      setKontakt(lebenslaufKontakt(p.profil))
      // Das Design kommt aus dem Menü Lebenslauf, damit eine spätere Wahl auch hier gilt.
      const gewaehlt = alsLebenslauf(p.profil?.lebenslauf_json)
      setDokument(mitFarbe({ ...fassung, vorlage: gewaehlt?.vorlage ?? fassung.vorlage }, gewaehlt ? gewaehlt.farbe : fassung.farbe))
      document.title = dateiname('lebenslauf', b.bewerbung.firma, 'pdf').replace(/\.pdf$/, '')
    })
  }, [id, userId])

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
          Im Druckfenster bei „Ziel“ <strong>„Als PDF speichern“</strong> wählen. Der vorgeschlagene Name enthält Firma
          und Datum.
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
