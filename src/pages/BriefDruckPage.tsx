import '../components/bewerbung/dokumente.css'
import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { baueBrief, dateiname, type Brief } from '../lib/brief'
import { briefStil } from '../lib/briefGestaltung'
import { ladeBewerbung, ladeProfil, ladeUnterschrift } from '../lib/supabase'
import { leseUnterschrift, unterschriftGroesse } from '../lib/unterschrift'

interface Unterschrift {
  url: string
  breiteCm: number
  hoeheCm: number
}

/**
 * Druckansicht des Anschreibens (A4). Öffnet sich in einem neuen Tab und startet den Druckdialog –
 * dort „Als PDF speichern“ wählen. Das Layout steht in index.css unter „Brief“.
 * Mit `?unterschrift=0` wird die hinterlegte Unterschrift weggelassen.
 */
export function BriefDruckPage() {
  const { id } = useParams()
  const [suche] = useSearchParams()
  const mitUnterschrift = suche.get('unterschrift') !== '0'
  const { session } = useAuth()
  const userId = session?.user.id
  const [brief, setBrief] = useState<Brief | null>(null)
  const [unterschrift, setUnterschrift] = useState<Unterschrift | null>(null)
  /** Erst drucken, wenn auch das Unterschrift-Bild geladen ist – sonst fehlt es im PDF. */
  const [bildGeladen, setBildGeladen] = useState(false)
  const [fehler, setFehler] = useState(false)

  useEffect(() => {
    if (!id || !userId) return
    let abgebrochen = false
    let bildUrl: string | null = null
    Promise.all([
      ladeBewerbung(id),
      ladeProfil(userId),
      mitUnterschrift ? ladeUnterschrift(userId) : Promise.resolve({ bild: null }),
    ]).then(async ([b, p, u]) => {
      if (abgebrochen) return
      if (!b.bewerbung) {
        setFehler(true)
        return
      }
      if (u.bild) {
        const { breite, hoehe } = await leseUnterschrift(u.bild)
        bildUrl = URL.createObjectURL(u.bild)
        setUnterschrift({ url: bildUrl, ...unterschriftGroesse(breite, hoehe) })
      } else {
        setBildGeladen(true)
      }
      setBrief(baueBrief(b.bewerbung, p.profil))
      // Der Titel wird beim „Als PDF speichern“ als Dateiname vorgeschlagen.
      document.title = dateiname('anschreiben', b.bewerbung.firma, 'pdf').replace(/\.pdf$/, '')
    })
    return () => {
      abgebrochen = true
      if (bildUrl) URL.revokeObjectURL(bildUrl)
    }
  }, [id, userId, mitUnterschrift])

  // Druckdialog automatisch öffnen, sobald alles dargestellt ist (kurz warten, bis die Schrift geladen ist).
  useEffect(() => {
    if (!brief || !bildGeladen) return
    const timer = setTimeout(() => window.print(), 400)
    return () => clearTimeout(timer)
  }, [brief, bildGeladen])

  if (fehler) return <p role="alert" className="p-8 text-red-100">Die Bewerbung wurde nicht gefunden.</p>
  if (!brief) return <p role="status" className="p-8 text-white">Brief wird vorbereitet …</p>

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

      <article className="brief-blatt" style={briefStil(brief.gestaltung)}>
        <p className="brief-datum">{brief.datum}</p>
        <p className="brief-betreff">{brief.betreff}</p>
        <p>{brief.anrede}</p>
        {brief.absaetze.map((absatz, i) => (
          <p key={i}>{absatz}</p>
        ))}
        <p>{brief.schlusssatz}</p>
        <p className="brief-gruss">{brief.grussformel}</p>
        {unterschrift && (
          <img
            src={unterschrift.url}
            alt="Unterschrift"
            className="brief-unterschrift"
            style={{ width: `${unterschrift.breiteCm}cm`, height: `${unterschrift.hoeheCm}cm` }}
            onLoad={() => setBildGeladen(true)}
            onError={() => setBildGeladen(true)}
          />
        )}
        <p className={unterschrift ? 'brief-name brief-name-mit-unterschrift' : 'brief-name'}>{brief.name}</p>

        <footer className="brief-fuss">
          <p className="brief-fuss-name">{brief.fussName}</p>
          <p>{brief.fussKontakt}</p>
        </footer>
      </article>
    </main>
  )
}
