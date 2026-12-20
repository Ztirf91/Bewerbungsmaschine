import { useEffect, useState } from 'react'
import { ladeProfilfoto } from './supabase'

/** Lädt das Profilfoto der Person und gibt eine Vorschau-Adresse zurück. Ohne Foto: null. */
export function useProfilfoto(userId: string | undefined) {
  const [url, setUrl] = useState<string | null>(null)
  const [bild, setBild] = useState<Blob | null>(null)
  const [geladen, setGeladen] = useState(false)

  useEffect(() => {
    if (!userId) return
    let aktiv = true
    let aktuell: string | null = null
    ladeProfilfoto(userId).then(({ bild: geladenes }) => {
      if (!aktiv) return
      if (geladenes) {
        aktuell = URL.createObjectURL(geladenes)
        setBild(geladenes)
        setUrl(aktuell)
      } else {
        setBild(null)
        setUrl(null)
      }
      setGeladen(true)
    })
    return () => {
      aktiv = false
      if (aktuell) URL.revokeObjectURL(aktuell)
    }
  }, [userId])

  return { url, bild, geladen }
}
