// Bereitet ein Profilfoto im Browser auf: quadratisch zugeschnitten, verkleinert, als JPEG.
// Das Original bleibt auf dem Rechner. Gespeichert wird nur das bearbeitete Bild.

const KANTE = 600
const MAX_DATEI = 8 * 1024 * 1024

export class ProfilfotoFehler extends Error {}

export async function bereiteProfilfotoVor(datei: File): Promise<Blob> {
  if (!datei.type.startsWith('image/')) {
    throw new ProfilfotoFehler('Bitte ein Bild auswählen (PNG, JPG oder WebP).')
  }
  if (datei.size > MAX_DATEI) {
    throw new ProfilfotoFehler('Das Bild ist größer als 8 MB. Bitte ein kleineres Foto wählen.')
  }

  const bild = await createImageBitmap(datei)
  const seite = Math.min(bild.width, bild.height)
  const sx = Math.round((bild.width - seite) / 2)
  const sy = Math.round((bild.height - seite) / 2)

  const leinwand = document.createElement('canvas')
  leinwand.width = KANTE
  leinwand.height = KANTE
  const ctx = leinwand.getContext('2d')
  if (!ctx) {
    bild.close()
    throw new ProfilfotoFehler('Dein Browser kann das Bild nicht bearbeiten.')
  }
  ctx.drawImage(bild, sx, sy, seite, seite, 0, 0, KANTE, KANTE)
  bild.close()

  const blob = await new Promise<Blob | null>((fertig) => leinwand.toBlob(fertig, 'image/jpeg', 0.88))
  if (!blob) throw new ProfilfotoFehler('Das Bild konnte nicht gespeichert werden.')
  return blob
}

export async function profilfotoBytes(bild: Blob): Promise<Uint8Array> {
  return new Uint8Array(await bild.arrayBuffer())
}
