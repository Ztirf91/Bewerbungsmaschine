import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { ladeProfil, ladeUnterschrift } from '../../lib/supabase'
import { leseUnterschrift, unterschriftGroesse } from '../../lib/unterschrift'
import type { Profil } from '../../types'

/** Hinterlegte Unterschrift als Bildadresse mit den Maßen, in denen sie im Brief steht. */
export interface BriefUnterschrift {
  url: string
  breiteCm: number
  hoeheCm: number
}

/**
 * Was außer dem Text auf dem Briefblatt steht: das Profil (für die Fußzeile) und die Unterschrift.
 * stand: Zähler der Seite. Ändert er sich, wird die Unterschrift neu geladen (sie wurde gerade hinterlegt oder entfernt).
 * unterschrift ist null, wenn keine hinterlegt ist, und undefined, solange geladen wird.
 */
export function useBriefRahmen(stand = 0): { profil: Profil | null; unterschrift: BriefUnterschrift | null | undefined } {
  const userId = useAuth().session?.user.id
  const [profil, setProfil] = useState<Profil | null>(null)
  const [unterschrift, setUnterschrift] = useState<BriefUnterschrift | null | undefined>(undefined)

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

  useEffect(() => {
    if (!userId) return
    let abgebrochen = false
    let bildUrl: string | null = null
    ladeUnterschrift(userId).then(async ({ bild }) => {
      if (abgebrochen) return
      if (!bild) {
        setUnterschrift(null)
        return
      }
      const { breite, hoehe } = await leseUnterschrift(bild)
      if (abgebrochen) return
      bildUrl = URL.createObjectURL(bild)
      setUnterschrift({ url: bildUrl, ...unterschriftGroesse(breite, hoehe) })
    })
    return () => {
      abgebrochen = true
      if (bildUrl) URL.revokeObjectURL(bildUrl)
    }
  }, [userId, stand])

  return { profil, unterschrift }
}
