import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { baueBrief } from '../../lib/brief'
import { ladeProfil } from '../../lib/supabase'
import type { Bewerbung, Profil } from '../../types'

/** Breite eines A4-Blatts in CSS-Pixeln (210 mm bei 96 dpi). */
const BLATT_BREITE = 793.7

/**
 * Der Brief so, wie er im PDF aussieht, verkleinert auf die Spaltenbreite.
 * Zeigt den gespeicherten Stand und warnt, wenn der Text nicht mehr auf eine Seite passt.
 */
export function BriefVorschau({ bewerbung }: { bewerbung: Bewerbung }) {
  const { session } = useAuth()
  const userId = session?.user.id
  const [profil, setProfil] = useState<Profil | null>(null)
  const [massstab, setMassstab] = useState(0.4)
  const [zuLang, setZuLang] = useState(false)
  const rahmen = useRef<HTMLDivElement>(null)
  const blatt = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!userId) return
    let abgebrochen = false
    ladeProfil(userId).then(({ profil: geladen }) => {
      if (!abgebrochen) setProfil(geladen)
    })
    return () => {
      abgebrochen = true
    }
  }, [userId])

  // Maßstab an die Spaltenbreite anpassen und prüfen, ob der Text in die Fußzeile läuft.
  useEffect(() => {
    const aussen = rahmen.current
    if (!aussen) return
    const beobachter = new ResizeObserver(() => {
      setMassstab(Math.min(1, aussen.clientWidth / BLATT_BREITE))
      const name = blatt.current?.querySelector('.brief-name')
      const fuss = blatt.current?.querySelector('.brief-fuss')
      if (name && fuss) setZuLang(name.getBoundingClientRect().bottom > fuss.getBoundingClientRect().top)
    })
    beobachter.observe(aussen)
    if (blatt.current) beobachter.observe(blatt.current)
    return () => beobachter.disconnect()
  }, [])

  const brief = baueBrief(bewerbung, profil)

  return (
    <section id="vorschau" className="space-y-2 rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="text-lg font-semibold">So sieht der Brief aus</h2>
      {zuLang ? (
        <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Der Text passt nicht mehr auf eine Seite. Kürz einen Absatz, sonst läuft er in die Fußzeile.
        </p>
      ) : (
        <p className="text-xs text-gray-500">Gespeicherter Stand, passt auf eine Seite.</p>
      )}
      <div ref={rahmen} className="overflow-hidden rounded border border-gray-200 bg-gray-100" aria-hidden="true">
        {/* zoom statt transform: so stimmt auch die Höhe des Rahmens. */}
        <div style={{ zoom: massstab }}>
          <article ref={blatt} className="brief-blatt" style={{ margin: 0, boxShadow: 'none' }}>
            <p className="brief-datum">{brief.datum}</p>
            <p className="brief-betreff">{brief.betreff}</p>
            <p>{brief.anrede}</p>
            {brief.absaetze.map((absatz, i) => (
              <p key={i}>{absatz}</p>
            ))}
            <p>{brief.schlusssatz}</p>
            <p className="brief-gruss">{brief.grussformel}</p>
            <p className="brief-name">{brief.name}</p>
            <footer className="brief-fuss">
              <p className="brief-fuss-name">{brief.fussName}</p>
              <p>{brief.fussKontakt}</p>
            </footer>
          </article>
        </div>
      </div>
    </section>
  )
}
